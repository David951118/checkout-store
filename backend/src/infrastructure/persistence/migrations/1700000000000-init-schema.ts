import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitSchema1700000000000 implements MigrationInterface {
  name = 'InitSchema1700000000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE products (
        id             UUID PRIMARY KEY,
        name           VARCHAR(120) NOT NULL,
        description    TEXT NOT NULL,
        category       VARCHAR(60) NOT NULL,
        price_in_cents BIGINT NOT NULL CHECK (price_in_cents > 0),
        currency       CHAR(3) NOT NULL DEFAULT 'COP',
        stock          INTEGER NOT NULL CHECK (stock >= 0),
        image_url      VARCHAR(255) NOT NULL,
        created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_products_category ON products (category)`,
    );

    await queryRunner.query(`
      CREATE TABLE customers (
        id         UUID PRIMARY KEY,
        full_name  VARCHAR(120) NOT NULL,
        email      VARCHAR(160) NOT NULL UNIQUE,
        phone      VARCHAR(20) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE transactions (
        id                     UUID PRIMARY KEY,
        reference              VARCHAR(60) NOT NULL UNIQUE,
        customer_id            UUID NOT NULL REFERENCES customers (id),
        product_id             UUID NOT NULL REFERENCES products (id),
        quantity               INTEGER NOT NULL CHECK (quantity > 0),
        currency               CHAR(3) NOT NULL,
        amount_in_cents        BIGINT NOT NULL CHECK (amount_in_cents > 0),
        base_fee_in_cents      BIGINT NOT NULL CHECK (base_fee_in_cents >= 0),
        delivery_fee_in_cents  BIGINT NOT NULL CHECK (delivery_fee_in_cents >= 0),
        total_in_cents         BIGINT NOT NULL CHECK (total_in_cents > 0),
        status                 VARCHAR(20) NOT NULL DEFAULT 'PENDING'
          CHECK (status IN ('PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR')),
        status_message         VARCHAR(255),
        gateway_transaction_id VARCHAR(80),
        card_brand             VARCHAR(20),
        card_last_four         CHAR(4),
        payment_started_at     TIMESTAMPTZ,
        created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_transactions_customer ON transactions (customer_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX idx_transactions_product ON transactions (product_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE deliveries (
        id             UUID PRIMARY KEY,
        transaction_id UUID NOT NULL UNIQUE REFERENCES transactions (id),
        customer_id    UUID NOT NULL REFERENCES customers (id),
        status         VARCHAR(20) NOT NULL DEFAULT 'PENDING'
          CHECK (status IN ('PENDING', 'ASSIGNED', 'BACKORDERED', 'CANCELLED')),
        address        VARCHAR(200) NOT NULL,
        city           VARCHAR(80) NOT NULL,
        region         VARCHAR(80) NOT NULL,
        postal_code    VARCHAR(10),
        created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE deliveries`);
    await queryRunner.query(`DROP TABLE transactions`);
    await queryRunner.query(`DROP TABLE customers`);
    await queryRunner.query(`DROP TABLE products`);
  }
}
