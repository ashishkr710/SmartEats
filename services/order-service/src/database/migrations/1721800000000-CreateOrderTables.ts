import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Initial migration for the Order Service.
 * Creates: orders, order_status_history, outbox_events, coupons tables.
 */
export class CreateOrderTables1721800000000 implements MigrationInterface {
  name = 'CreateOrderTables1721800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Enums
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE order_status_enum AS ENUM (
          'PENDING', 'CONFIRMED', 'PREPARING', 'READY',
          'DRIVER_ASSIGNED', 'PICKED_UP', 'DELIVERED',
          'CANCELLED', 'REFUNDED'
        );
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE payment_status_enum AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'REFUNDED');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE discount_type_enum AS ENUM ('PERCENTAGE', 'FLAT');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    // orders
    await queryRunner.query(`
      CREATE TABLE "orders" (
        "id"                         UUID NOT NULL DEFAULT gen_random_uuid(),
        "customer_id"                UUID NOT NULL,
        "restaurant_id"              UUID NOT NULL,
        "idempotency_key"            VARCHAR(255) NOT NULL,
        "status"                     order_status_enum NOT NULL DEFAULT 'PENDING',
        "items"                      JSONB NOT NULL,
        "delivery_address"           JSONB NOT NULL,
        "subtotal"                   DECIMAL(10,2) NOT NULL,
        "delivery_fee"               DECIMAL(10,2) NOT NULL DEFAULT 30,
        "discount_amount"            DECIMAL(10,2) NOT NULL DEFAULT 0,
        "total_amount"               DECIMAL(10,2) NOT NULL,
        "coupon_code"                VARCHAR(50),
        "payment_status"             payment_status_enum NOT NULL DEFAULT 'PENDING',
        "stripe_payment_intent_id"   VARCHAR(255),
        "special_instructions"       TEXT,
        "driver_id"                  UUID,
        "estimated_delivery_at"      TIMESTAMPTZ,
        "delivered_at"               TIMESTAMPTZ,
        "cancelled_at"               TIMESTAMPTZ,
        "cancellation_reason"        TEXT,
        "created_at"                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_orders" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_orders_idempotency_key" UNIQUE ("idempotency_key")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_orders_customer_id" ON "orders" ("customer_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_orders_restaurant_id" ON "orders" ("restaurant_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_orders_status" ON "orders" ("status")`);

    // order_status_history
    await queryRunner.query(`
      CREATE TABLE "order_status_history" (
        "id"          UUID NOT NULL DEFAULT gen_random_uuid(),
        "order_id"    UUID NOT NULL,
        "status"      order_status_enum NOT NULL,
        "note"        TEXT,
        "changed_by"  UUID,
        "changed_at"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_order_status_history" PRIMARY KEY ("id"),
        CONSTRAINT "FK_order_status_history_order_id"
          FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_order_status_history_order_id" ON "order_status_history" ("order_id")`);

    // outbox_events
    await queryRunner.query(`
      CREATE TABLE "outbox_events" (
        "id"              UUID NOT NULL DEFAULT gen_random_uuid(),
        "aggregate_id"    UUID NOT NULL,
        "aggregate_type"  VARCHAR(100) NOT NULL,
        "event_type"      VARCHAR(255) NOT NULL,
        "payload"         JSONB NOT NULL,
        "published"       BOOLEAN NOT NULL DEFAULT FALSE,
        "published_at"    TIMESTAMPTZ,
        "created_at"      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_outbox_events" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_outbox_events_published" ON "outbox_events" ("published")`);
    await queryRunner.query(`CREATE INDEX "IDX_outbox_events_aggregate_id" ON "outbox_events" ("aggregate_id")`);

    // coupons
    await queryRunner.query(`
      CREATE TABLE "coupons" (
        "id"               UUID NOT NULL DEFAULT gen_random_uuid(),
        "code"             VARCHAR(50) NOT NULL,
        "discount_type"    discount_type_enum NOT NULL,
        "discount_value"   DECIMAL(10,2) NOT NULL,
        "min_order_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
        "max_discount"     DECIMAL(10,2),
        "uses_remaining"   INTEGER,
        "expires_at"       TIMESTAMPTZ,
        "is_active"        BOOLEAN NOT NULL DEFAULT TRUE,
        "created_at"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_coupons" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_coupons_code" UNIQUE ("code")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "coupons"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "outbox_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "order_status_history"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "orders"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "discount_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "payment_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "order_status_enum"`);
  }
}
