import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialDeliverySchema1721900000000 implements MigrationInterface {
  name = 'InitialDeliverySchema1721900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Enums
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE vehicle_type_enum AS ENUM ('BIKE', 'SCOOTER', 'CAR');
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE delivery_status_enum AS ENUM (
          'ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'DELIVERED', 'FAILED'
        );
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    // driver_profiles
    await queryRunner.query(`
      CREATE TABLE "driver_profiles" (
        "id"               UUID NOT NULL,
        "full_name"        VARCHAR(255) NOT NULL,
        "phone"            VARCHAR(20) NOT NULL,
        "vehicle_type"     vehicle_type_enum NOT NULL,
        "vehicle_number"   VARCHAR(50) NOT NULL,
        "city"             VARCHAR(100) NOT NULL,
        "is_verified"      BOOLEAN NOT NULL DEFAULT FALSE,
        "rating"           DECIMAL(3,2) NOT NULL DEFAULT 5.0,
        "total_deliveries" INTEGER NOT NULL DEFAULT 0,
        "created_at"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_driver_profiles" PRIMARY KEY ("id")
      )
    `);

    // deliveries
    await queryRunner.query(`
      CREATE TABLE "deliveries" (
        "id"                         UUID NOT NULL DEFAULT gen_random_uuid(),
        "order_id"                   UUID NOT NULL,
        "driver_id"                  UUID,
        "status"                     delivery_status_enum NOT NULL DEFAULT 'ASSIGNED',
        "pickup_lat"                 DECIMAL(10,7) NOT NULL,
        "pickup_lng"                 DECIMAL(10,7) NOT NULL,
        "dropoff_lat"                DECIMAL(10,7) NOT NULL,
        "dropoff_lng"                DECIMAL(10,7) NOT NULL,
        "assigned_at"                TIMESTAMPTZ,
        "accepted_at"                TIMESTAMPTZ,
        "picked_up_at"               TIMESTAMPTZ,
        "delivered_at"               TIMESTAMPTZ,
        "estimated_delivery_minutes" INTEGER,
        "distance_km"                DECIMAL(5,2),
        "created_at"                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_deliveries" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_deliveries_order_id" UNIQUE ("order_id"),
        CONSTRAINT "FK_deliveries_driver_id"
          FOREIGN KEY ("driver_id") REFERENCES "driver_profiles"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_deliveries_driver_id" ON "deliveries" ("driver_id")`);

    // delivery_locations
    await queryRunner.query(`
      CREATE TABLE "delivery_locations" (
        "id"          UUID NOT NULL DEFAULT gen_random_uuid(),
        "delivery_id" UUID NOT NULL,
        "driver_id"   UUID NOT NULL,
        "latitude"    DECIMAL(10,7) NOT NULL,
        "longitude"   DECIMAL(10,7) NOT NULL,
        "speed"       DECIMAL(5,2),
        "heading"     DECIMAL(5,2),
        "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_delivery_locations" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_delivery_locations_delivery_id" ON "delivery_locations" ("delivery_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_delivery_locations_recorded_at" ON "delivery_locations" ("recorded_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "delivery_locations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "deliveries"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "driver_profiles"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "delivery_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "vehicle_type_enum"`);
  }
}
