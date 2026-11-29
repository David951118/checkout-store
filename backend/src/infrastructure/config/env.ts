import * as Joi from 'joi';

export interface Env {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  CORS_ORIGINS: string;
  DATABASE_URL: string;
  DATABASE_SSL: boolean;
  PAYMENT_GATEWAY_URL: string;
  PAYMENT_GATEWAY_PRIVATE_KEY: string;
  PAYMENT_GATEWAY_INTEGRITY_SECRET: string;
  PAYMENT_GATEWAY_TIMEOUT_MS: number;
  PAYMENT_POLL_ATTEMPTS: number;
  PAYMENT_POLL_DELAY_MS: number;
  BASE_FEE_IN_CENTS: number;
  DELIVERY_FEE_IN_CENTS: number;
}

const schema = Joi.object<Env, true>({
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),
  PORT: Joi.number().port().default(3000),
  CORS_ORIGINS: Joi.string().default('http://localhost:5173'),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
  DATABASE_SSL: Joi.boolean().default(false),
  PAYMENT_GATEWAY_URL: Joi.string().uri({ scheme: 'https' }).required(),
  PAYMENT_GATEWAY_PRIVATE_KEY: Joi.string().required(),
  PAYMENT_GATEWAY_INTEGRITY_SECRET: Joi.string().required(),
  PAYMENT_GATEWAY_TIMEOUT_MS: Joi.number().integer().min(1000).default(10_000),
  PAYMENT_POLL_ATTEMPTS: Joi.number().integer().min(0).default(6),
  PAYMENT_POLL_DELAY_MS: Joi.number().integer().min(0).default(1500),
  BASE_FEE_IN_CENTS: Joi.number().integer().min(0).default(250_000),
  DELIVERY_FEE_IN_CENTS: Joi.number().integer().min(0).default(800_000),
});

/** Fails fast at start-up when the environment is incomplete or malformed. */
export const validateEnv = (raw: Record<string, unknown>): Env => {
  const result = schema.validate(raw, {
    allowUnknown: true,
    stripUnknown: true,
    abortEarly: false,
  });
  if (result.error) {
    throw new Error(`Invalid environment: ${result.error.message}`);
  }
  return result.value;
};
