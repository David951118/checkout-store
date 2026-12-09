import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Orders now charge VAT (IVA) over the base value of their products. The
 * amount is kept in its own column of the transaction. Orders made before
 * the VAT existed keep a VAT of zero and the total they were charged.
 */
export class TransactionVat1700000000003 implements MigrationInterface {
  name = 'TransactionVat1700000000003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE transactions
        ADD COLUMN vat_in_cents BIGINT NOT NULL DEFAULT 0
          CHECK (vat_in_cents >= 0)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE transactions DROP COLUMN vat_in_cents`,
    );
  }
}
