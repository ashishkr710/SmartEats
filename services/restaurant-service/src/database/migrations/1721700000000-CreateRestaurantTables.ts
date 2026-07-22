import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Initial migration: creates all restaurant service tables.
 *
 * Tables created:
 *  - restaurants
 *  - menu_categories
 *  - menu_items
 *  - restaurant_reviews
 */
export class CreateRestaurantTables1721700000000 implements MigrationInterface {
  name = 'CreateRestaurantTables1721700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // restaurants
    await queryRunner.query(`
      CREATE TABLE "restaurants" (
        "id"                UUID NOT NULL DEFAULT gen_random_uuid(),
        "owner_id"          UUID NOT NULL,
        "name"              VARCHAR(200) NOT NULL,
        "slug"              VARCHAR(200) NOT NULL,
        "description"       TEXT,
        "cuisine_types"     TEXT[] NOT NULL DEFAULT '{}',
        "logo_url"          VARCHAR(500),
        "cover_image_url"   VARCHAR(500),
        "address_line1"     VARCHAR(255) NOT NULL,
        "address_line2"     VARCHAR(255),
        "city"              VARCHAR(100) NOT NULL,
        "state"             VARCHAR(100) NOT NULL,
        "postal_code"       VARCHAR(20) NOT NULL,
        "country"           VARCHAR(2) NOT NULL DEFAULT 'IN',
        "latitude"          DECIMAL(10,8) NOT NULL,
        "longitude"         DECIMAL(11,8) NOT NULL,
        "phone"             VARCHAR(20),
        "email"             VARCHAR(255),
        "is_active"         BOOLEAN NOT NULL DEFAULT FALSE,
        "is_open"           BOOLEAN NOT NULL DEFAULT FALSE,
        "is_veg"            BOOLEAN NOT NULL DEFAULT FALSE,
        "min_order_amount"  DECIMAL(10,2) NOT NULL DEFAULT 0,
        "delivery_fee"      DECIMAL(10,2) NOT NULL DEFAULT 0,
        "avg_delivery_time" INTEGER NOT NULL DEFAULT 30,
        "average_rating"    DECIMAL(3,2) NOT NULL DEFAULT 0,
        "total_reviews"     INTEGER NOT NULL DEFAULT 0,
        "opening_hours"     JSONB NOT NULL DEFAULT '{"monday":{"open":"09:00","close":"22:00","isOpen":true},"tuesday":{"open":"09:00","close":"22:00","isOpen":true},"wednesday":{"open":"09:00","close":"22:00","isOpen":true},"thursday":{"open":"09:00","close":"22:00","isOpen":true},"friday":{"open":"09:00","close":"22:00","isOpen":true},"saturday":{"open":"10:00","close":"23:00","isOpen":true},"sunday":{"open":"10:00","close":"22:00","isOpen":true}}',
        "tags"              TEXT[] NOT NULL DEFAULT '{}',
        "created_at"        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_restaurants" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_restaurants_slug" UNIQUE ("slug")
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_restaurants_owner_id" ON "restaurants" ("owner_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_restaurants_city" ON "restaurants" ("city")`);
    await queryRunner.query(`CREATE INDEX "IDX_restaurants_slug" ON "restaurants" ("slug")`);
    await queryRunner.query(`CREATE INDEX "IDX_restaurants_is_active_is_open" ON "restaurants" ("is_active", "is_open")`);

    // menu_categories
    await queryRunner.query(`
      CREATE TABLE "menu_categories" (
        "id"            UUID NOT NULL DEFAULT gen_random_uuid(),
        "restaurant_id" UUID NOT NULL,
        "name"          VARCHAR(100) NOT NULL,
        "description"   TEXT,
        "sort_order"    INTEGER NOT NULL DEFAULT 0,
        "is_active"     BOOLEAN NOT NULL DEFAULT TRUE,
        "created_at"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_menu_categories" PRIMARY KEY ("id"),
        CONSTRAINT "FK_menu_categories_restaurant_id"
          FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_menu_categories_restaurant_id" ON "menu_categories" ("restaurant_id")`);

    // menu_items
    await queryRunner.query(`
      CREATE TABLE "menu_items" (
        "id"                UUID NOT NULL DEFAULT gen_random_uuid(),
        "restaurant_id"     UUID NOT NULL,
        "category_id"       UUID,
        "name"              VARCHAR(200) NOT NULL,
        "description"       TEXT,
        "image_url"         VARCHAR(500),
        "price"             DECIMAL(10,2) NOT NULL,
        "discounted_price"  DECIMAL(10,2),
        "is_veg"            BOOLEAN NOT NULL DEFAULT FALSE,
        "is_vegan"          BOOLEAN NOT NULL DEFAULT FALSE,
        "is_available"      BOOLEAN NOT NULL DEFAULT TRUE,
        "stock_count"       INTEGER,
        "allergens"         TEXT[] NOT NULL DEFAULT '{}',
        "nutritional_info"  JSONB,
        "sort_order"        INTEGER NOT NULL DEFAULT 0,
        "created_at"        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_menu_items" PRIMARY KEY ("id"),
        CONSTRAINT "FK_menu_items_restaurant_id"
          FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_menu_items_category_id"
          FOREIGN KEY ("category_id") REFERENCES "menu_categories"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_menu_items_restaurant_id" ON "menu_items" ("restaurant_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_menu_items_category_id" ON "menu_items" ("category_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_menu_items_is_available" ON "menu_items" ("is_available")`);

    // restaurant_reviews
    await queryRunner.query(`
      CREATE TABLE "restaurant_reviews" (
        "id"            UUID NOT NULL DEFAULT gen_random_uuid(),
        "restaurant_id" UUID NOT NULL,
        "customer_id"   UUID NOT NULL,
        "order_id"      UUID NOT NULL,
        "rating"        SMALLINT NOT NULL,
        "comment"       TEXT,
        "owner_reply"   TEXT,
        "created_at"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_restaurant_reviews" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_reviews_customer_order" UNIQUE ("customer_id", "order_id"),
        CONSTRAINT "UQ_reviews_order_id" UNIQUE ("order_id"),
        CONSTRAINT "CHK_reviews_rating" CHECK ("rating" >= 1 AND "rating" <= 5),
        CONSTRAINT "FK_restaurant_reviews_restaurant_id"
          FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX "IDX_restaurant_reviews_restaurant_id" ON "restaurant_reviews" ("restaurant_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_restaurant_reviews_customer_id" ON "restaurant_reviews" ("customer_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "restaurant_reviews"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "menu_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "menu_categories"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "restaurants"`);
  }
}
