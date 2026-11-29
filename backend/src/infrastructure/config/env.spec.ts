import { validateEnv } from './env';

const required = {
  DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
  PAYMENT_GATEWAY_URL: 'https://gateway.test/v1',
  PAYMENT_GATEWAY_PRIVATE_KEY: 'prv_test_key',
  PAYMENT_GATEWAY_INTEGRITY_SECRET: 'integrity',
};

describe('validateEnv', () => {
  it('fills the defaults and converts the types', () => {
    const env = validateEnv({
      ...required,
      PORT: '4000',
      DATABASE_SSL: 'true',
      UNRELATED: 'ignored',
    });

    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 4000,
      DATABASE_SSL: true,
      CORS_ORIGINS: 'http://localhost:5173',
      BASE_FEE_IN_CENTS: 250_000,
      DELIVERY_FEE_IN_CENTS: 800_000,
      PAYMENT_POLL_ATTEMPTS: 6,
    });
    expect(env).not.toHaveProperty('UNRELATED');
  });

  it('reports every missing secret at once', () => {
    expect(() => validateEnv({})).toThrow(
      /DATABASE_URL.*PAYMENT_GATEWAY_URL.*PAYMENT_GATEWAY_PRIVATE_KEY/s,
    );
  });

  it('requires an HTTPS payment gateway', () => {
    expect(() =>
      validateEnv({ ...required, PAYMENT_GATEWAY_URL: 'http://gateway.test' }),
    ).toThrow(/PAYMENT_GATEWAY_URL/);
  });
});
