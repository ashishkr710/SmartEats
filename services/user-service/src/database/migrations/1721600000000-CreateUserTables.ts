import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Initial migration: creates all user service tables.
 *
 * Tables created:
 *  - user_profiles
 *  - customer_profiles
 *  - delivery_addresses
 *  - favorite_restaurants
 *  - ai_taste_profiles
 *  - driver_profiles
 */
export class CreateUserTables1721600000000 implements MigrationInterface {
  name = 'CreateUserTables1721600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Enums
    await queryRunner.query(`
      CREATE TYPE "user_role" AS ENUM (
        'CUSTOMER', 'DRIVER', 'RESTAURANT_OWNER', 'ADMIN'
      )
    `);

    await queryRunner.query(`
      CREATE TYPE "spice_preference" AS ENUM (
        'NONE', 'MILD', 'MEDIUM', 'HOT', 'EXTRA_HOT'
      )
    `);

    await queryRunner.query(`
      CREATE TYPE "vehicle_type" AS ENUM (
        'BIKE', 'SCOOTER', 'CAR', 'BICYCLE'
      )
    `);

    // user_profiles
    await queryRunner.query(`
      CREATE TABLE "user_profiles" (
        "id"                       UUID NOT NULL,
        "first_name"               VARCHAR(100) NOT NULL,
        "last_name"                VARCHAR(100),
        "avatar_url"               VARCHAR(500),
        "email"                    VARCHAR(255) NOT NULL,
        "phone"                    VARCHAR(20),
        "role"                     "user_role" NOT NULL DEFAULT 'CUSTOMER',
        "is_active"                BOOLEAN NOT NULL DEFAULT TRUE,
        "notification_preferences" JSONB NOT NULL DEFAULT '{"email":true,"sms":true,"push":true,"orderUpdates":true,"promotions":false,"newsletters":false}',
        "created_at"               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_user_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_user_profiles_email" UNIQUE ("email")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_user_profiles_email" ON "user_profiles" ("email")`);
    await queryRunner.query(`CREATE INDEX "IDX_user_profiles_role" ON "user_profiles" ("role")`);

    // customer_profiles
    await queryRunner.query(`
      CREATE TABLE "customer_profiles" (
        "id"                   UUID NOT NULL,
        "dietary_preferences"  TEXT[] NOT NULL DEFAULT '{}',
        "spice_preference"     "spice_preference" NOT NULL DEFAULT 'MEDIUM',
        "allergies"            TEXT[] NOT NULL DEFAULT '{}',
        "favorite_cuisines"    TEXT[] NOT NULL DEFAULT '{}',
        "total_orders"         INTEGER NOT NULL DEFAULT 0,
        "loyalty_points"       INTEGER NOT NULL DEFAULT 0,
        "created_at"           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_customer_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "FK_customer_profiles_user_profiles"
          FOREIGN KEY ("id") REFERENCES "user_profiles"("id") ON DELETE CASCADE
      )
    `);

    // delivery_addresses
    await queryRunner.query(`
      CREATE TABLE "delivery_addresses" (
        "id"          UUID NOT NULL DEFAULT gen_random_uuid(),
        "customer_id" UUID NOT NULL,
        "label"       VARCHAR(50) NOT NULL DEFAULT 'Home',
        "line1"       VARCHAR(255) NOT NULL,
        "line2"       VARCHAR(255),
        "city"        VARCHAR(100) NOT NULL,
        "state"       VARCHAR(100) NOT NULL,
        "postal_code" VARCHAR(20) NOT NULL,
        "country"     VARCHAR(2) NOT NULL DEFAULT 'IN',
        "latitude"    DECIMAL(10,8) NOT NULL,
        "longitude"   DECIMAL(11,8) NOT NULL,
        "is_default"  BOOLEAN NOT NULL DEFAULT FALSE,
        "created_at"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_delivery_addresses" PRIMARY KEY ("id"),
        CONSTRAINT "FK_delivery_addresses_customer_id"
          FOREIGN KEY ("customer_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_delivery_addresses_customer_id" ON "delivery_addresses" ("customer_id")`);

    // favorite_restaurants
    await queryRunner.query(`
      CREATE TABLE "favorite_restaurants" (
        "id"            UUID NOT NULL DEFAULT gen_random_uuid(),
        "customer_id"   UUID NOT NULL,
        "restaurant_id" UUID NOT NULL,
        "created_at"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_favorite_restaurants" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_favorite_restaurants" UNIQUE ("customer_id", "restaurant_id"),
        CONSTRAINT "FK_favorite_restaurants_customer_id"
          FOREIGN KEY ("customer_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_favorite_restaurants_customer_id" ON "favorite_restaurants" ("customer_id")`);

    // ai_taste_profiles
    await queryRunner.query(`
      CREATE TABLE "ai_taste_profiles" (
        "id"                    UUID NOT NULL DEFAULT gen_random_uuid(),
        "customer_id"           UUID NOT NULL,
        "cuisine_scores"        JSONB NOT NULL DEFAULT '{}',
        "cuisine_order_counts"  JSONB NOT NULL DEFAULT '{}',
        "top_dishes"            TEXT[] NOT NULL DEFAULT '{}',
        "detected_preferences"  TEXT[] NOT NULL DEFAULT '{}',
        "total_orders_analyzed" INTEGER NOT NULL DEFAULT 0,
        "last_updated_at"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_ai_taste_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_ai_taste_profiles_customer_id" UNIQUE ("customer_id"),
        CONSTRAINT "FK_ai_taste_profiles_customer_id"
          FOREIGN KEY ("customer_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE
      )
    `);

    // driver_profiles
    await queryRunner.query(`
      CREATE TABLE "driver_profiles" (
        "id"               UUID NOT NULL,
        "vehicle_type"     "vehicle_type",
        "vehicle_number"   VARCHAR(20),
        "vehicle_color"    VARCHAR(50),
        "is_available"     BOOLEAN NOT NULL DEFAULT FALSE,
        "current_lat"      DECIMAL(10,8),
        "current_lng"      DECIMAL(11,8),
        "total_deliveries" INTEGER NOT NULL DEFAULT 0,
        "average_rating"   DECIMAL(3,2) NOT NULL DEFAULT 0,
        "total_ratings"    INTEGER NOT NULL DEFAULT 0,
        "created_at"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_driver_profiles" PRIMARY KEY ("id"),
        CONSTRAINT "FK_driver_profiles_user_profiles"
          FOREIGN KEY ("id") REFERENCES "user_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_driver_profiles_is_available" ON "driver_profiles" ("is_available")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "driver_profiles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ai_taste_profiles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "favorite_restaurants"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "delivery_addresses"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "customer_profiles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_profiles"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "vehicle_type"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "spice_preference"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "user_role"`);
  }
}
