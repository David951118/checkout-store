import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * An order can now hold several products (a cart). The product and the
 * quantity move from the transaction to its own table of lines, which also
 * keeps the name and the unit price the product had when it was bought.
 */
export class TransactionItems1700000000002 implements MigrationInterface {
  name = 'TransactionItems1700000000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE transaction_items (
        transaction_id      UUID NOT NULL REFERENCES transactions (id) ON DELETE CASCADE,
        product_id          UUID NOT NULL REFERENCES products (id),
        product_name        VARCHAR(120) NOT NULL,
        unit_price_in_cents BIGINT NOT NULL CHECK (unit_price_in_cents > 0),
        quantity            INTEGER NOT NULL CHECK (quantity > 0),
        PRIMARY KEY (transaction_id, product_id)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_transaction_items_product ON transaction_items (product_id)`,
    );
    await queryRunner.query(`
      INSERT INTO transaction_items
        (transaction_id, product_id, product_name, unit_price_in_cents, quantity)
      SELECT t.id, t.product_id, p.name, t.amount_in_cents / t.quantity, t.quantity
      FROM transactions t
      JOIN products p ON p.id = t.product_id
    `);
    await queryRunner.query(
      `ALTER TABLE transactions DROP COLUMN product_id, DROP COLUMN quantity`,
    );
  }

  /** Goes back to one product per order, keeping the first line of each. */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE transactions
        ADD COLUMN product_id UUID REFERENCES products (id),
        ADD COLUMN quantity INTEGER CHECK (quantity > 0)
    `);
    await queryRunner.query(`
      UPDATE transactions t
      SET product_id = line.product_id, quantity = line.quantity
      FROM (
        SELECT DISTINCT ON (transaction_id) transaction_id, product_id, quantity
        FROM transaction_items
        ORDER BY transaction_id, product_name
      ) line
      WHERE line.transaction_id = t.id
    `);
    await queryRunner.query(`
      ALTER TABLE transactions
        ALTER COLUMN product_id SET NOT NULL,
        ALTER COLUMN quantity SET NOT NULL
    `);
    await queryRunner.query(
      `CREATE INDEX idx_transactions_product ON transactions (product_id)`,
    );
    await queryRunner.query(`DROP TABLE transaction_items`);
  }
}
