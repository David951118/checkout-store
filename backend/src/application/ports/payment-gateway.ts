import { AppError } from '../../domain/errors';
import { TransactionStatus } from '../../domain/transaction';
import { Result } from '../../shared/result';

export interface ChargeRequest {
  reference: string;
  amountInCents: number;
  currency: string;
  customerEmail: string;
  cardToken: string;
  installments: number;
  acceptanceToken: string;
  personalDataAuthToken?: string;
}

export interface GatewayPayment {
  id: string | null;
  status: TransactionStatus;
  statusMessage: string | null;
}

export interface PaymentGateway {
  charge(request: ChargeRequest): Promise<Result<GatewayPayment, AppError>>;
  getPayment(id: string): Promise<Result<GatewayPayment, AppError>>;
}

/** How long a use case waits for the gateway to reach a final status. */
export interface PaymentPolling {
  attempts: number;
  delayMs: number;
}
