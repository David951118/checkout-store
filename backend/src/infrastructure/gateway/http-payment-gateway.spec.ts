import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { ChargeRequest } from '../../application/ports/payment-gateway';
import { HttpPaymentGateway } from './http-payment-gateway';

const options = {
  baseUrl: 'https://gateway.test/v1',
  privateKey: 'prv_test_key',
  integritySecret: 'integrity_secret',
  timeoutMs: 5000,
};

const charge: ChargeRequest = {
  reference: 'ORD-1',
  amountInCents: 21_050_000,
  currency: 'COP',
  customerEmail: 'ada@example.com',
  cardToken: 'tok_test_1',
  installments: 3,
  acceptanceToken: 'acceptance',
  personalDataAuthToken: 'personal',
};

const respond = (status: number, body: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  }) as Response;

describe('HttpPaymentGateway', () => {
  const fetchMock = jest.spyOn(globalThis, 'fetch');
  const gateway = new HttpPaymentGateway(options);

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
  });
  beforeEach(() => fetchMock.mockReset());
  afterAll(() => jest.restoreAllMocks());

  it('creates a signed card transaction with the private key', async () => {
    fetchMock.mockResolvedValue(
      respond(201, { data: { id: 'gw-1', status: 'PENDING' } }),
    );

    const result = await gateway.charge(charge);

    expect(result).toEqual({
      ok: true,
      value: { id: 'gw-1', status: 'PENDING', statusMessage: null },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://gateway.test/v1/transactions');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer prv_test_key',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      reference: 'ORD-1',
      amount_in_cents: 21_050_000,
      currency: 'COP',
      customer_email: 'ada@example.com',
      signature: createHash('sha256')
        .update('ORD-121050000COPintegrity_secret')
        .digest('hex'),
      acceptance_token: 'acceptance',
      accept_personal_auth: 'personal',
      payment_method: { type: 'CARD', token: 'tok_test_1', installments: 3 },
    });
  });

  it('never sends the integrity secret to the gateway', async () => {
    fetchMock.mockResolvedValue(respond(201, { data: { id: 'gw-1' } }));

    await gateway.charge(charge);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.body as string).not.toContain('integrity_secret');
  });

  it('reads the status of a payment', async () => {
    fetchMock.mockResolvedValue(
      respond(200, {
        data: {
          id: 'gw/1',
          status: 'DECLINED',
          status_message: 'Insufficient funds',
        },
      }),
    );

    const result = await gateway.getPayment('gw/1');

    expect(result).toEqual({
      ok: true,
      value: {
        id: 'gw/1',
        status: 'DECLINED',
        statusMessage: 'Insufficient funds',
      },
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://gateway.test/v1/transactions/gw%2F1');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
  });

  it('treats an unknown status as still pending', async () => {
    fetchMock.mockResolvedValue(
      respond(200, { data: { id: 'gw-1', status: 'SOMETHING_NEW' } }),
    );

    const result = await gateway.getPayment('gw-1');

    expect(result).toMatchObject({ ok: true, value: { status: 'PENDING' } });
  });

  it('fails with the gateway reason when the request is rejected', async () => {
    fetchMock.mockResolvedValue(
      respond(422, {
        error: { type: 'INPUT_VALIDATION_ERROR', reason: 'Invalid token' },
      }),
    );

    const result = await gateway.charge(charge);

    expect(result).toEqual({
      ok: false,
      error: { kind: 'GATEWAY', message: 'Invalid token' },
    });
  });

  it('fails with a generic message when the body is not JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      json: () => Promise.reject(new Error('not json')),
    } as Response);

    const result = await gateway.charge(charge);

    expect(result).toEqual({
      ok: false,
      error: {
        kind: 'GATEWAY',
        message: 'The payment gateway rejected the request',
      },
    });
  });

  it('fails without throwing when the gateway cannot be reached', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'));

    const result = await gateway.getPayment('gw-1');

    expect(result).toEqual({
      ok: false,
      error: {
        kind: 'GATEWAY',
        message: 'The payment gateway could not be reached',
      },
    });
  });
});
