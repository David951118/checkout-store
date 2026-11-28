import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  ChargeRequest,
  GatewayPayment,
  PaymentGateway,
} from '../../application/ports/payment-gateway';
import { AppError, appError } from '../../domain/errors';
import { TransactionStatus } from '../../domain/transaction';
import { Result, err, ok } from '../../shared/result';

export interface GatewayOptions {
  baseUrl: string;
  privateKey: string;
  integritySecret: string;
  timeoutMs: number;
}

interface GatewayResponse {
  data?: { id?: string; status?: string; status_message?: string | null };
  error?: { type?: string; reason?: string };
}

const KNOWN_STATUSES = new Set<string>(Object.values(TransactionStatus));

const toPayment = (
  data: NonNullable<GatewayResponse['data']>,
): GatewayPayment => ({
  id: data.id ?? null,
  // An unknown status is treated as "not decided yet" so nothing is cancelled.
  status:
    data.status && KNOWN_STATUSES.has(data.status)
      ? (data.status as TransactionStatus)
      : TransactionStatus.PENDING,
  statusMessage: data.status_message ?? null,
});

/**
 * Driven adapter for the card payment gateway REST API.
 * The private key and the integrity secret never leave the backend.
 */
export class HttpPaymentGateway implements PaymentGateway {
  private readonly logger = new Logger(HttpPaymentGateway.name);

  constructor(private readonly options: GatewayOptions) {}

  charge(request: ChargeRequest): Promise<Result<GatewayPayment, AppError>> {
    return this.send('POST', '/transactions', {
      reference: request.reference,
      amount_in_cents: request.amountInCents,
      currency: request.currency,
      customer_email: request.customerEmail,
      signature: this.sign(request),
      acceptance_token: request.acceptanceToken,
      accept_personal_auth: request.personalDataAuthToken,
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
    });
  }

  getPayment(id: string): Promise<Result<GatewayPayment, AppError>> {
    return this.send('GET', `/transactions/${encodeURIComponent(id)}`);
  }

  /** Integrity signature: proves the amount was not tampered with. */
  private sign(request: ChargeRequest): string {
    const { reference, amountInCents, currency } = request;
    return createHash('sha256')
      .update(
        `${reference}${amountInCents}${currency}${this.options.integritySecret}`,
      )
      .digest('hex');
  }

  private async send(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<Result<GatewayPayment, AppError>> {
    try {
      const response = await fetch(`${this.options.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.options.privateKey}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
      const payload = (await response
        .json()
        .catch(() => ({}))) as GatewayResponse;

      if (!response.ok || !payload.data) {
        this.logger.warn(
          `${method} ${path} rejected (${response.status}): ${JSON.stringify(payload.error ?? {})}`,
        );
        return err(
          appError(
            'GATEWAY',
            payload.error?.reason ?? 'The payment gateway rejected the request',
          ),
        );
      }
      return ok(toPayment(payload.data));
    } catch (error) {
      this.logger.error(`${method} ${path} failed: ${String(error)}`);
      return err(
        appError('GATEWAY', 'The payment gateway could not be reached'),
      );
    }
  }
}
