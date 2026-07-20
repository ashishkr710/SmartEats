import { type MigrationInterface, type QueryRunner } from 'typeorm';

/**
 * Initial migration: creates the auth service tables.
 *
 * Tables created:
 *  - users_auth
 *  - refresh_tokens
 *  - password_reset_tokens
 */
export class CreateAuthTables1721500000000 implements MigrationInterface {
  name = 'CreateAuthTables1721500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create user_role enum
    await queryRunner.query(`
      CREATE TYPE "user_role" AS ENUM (
        'CUSTOMER', 'DRIVER', 'RESTAURANT_OWNER', 'ADMIN'
      )
    `);

    // Create users_auth table
    await queryRunner.query(`
      CREATE TABLE "users_auth" (
        "id"           UUID NOT NULL DEFAULT gen_random_uuid(),
        "email"        VARCHAR(255) NOT NULL,
        "phone"        VARCHAR(20),
        "password_hash" VARCHAR(255) NOT NULL,
        "role"         "user_role" NOT NULL DEFAULT 'CUSTOMER',
        "is_active"    BOOLEAN NOT NULL DEFAULT TRUE,
        "is_verified"  BOOLEAN NOT NULL DEFAULT FALSE,
        "created_at"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updated_at"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "deleted_at"   TIMESTAMPTZ,
        CONSTRAINT "PK_users_auth" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_auth_email" UNIQUE ("email"),
        CONSTRAINT "UQ_users_auth_phone" UNIQUE ("phone")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_users_auth_email" ON "users_auth" ("email")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_users_auth_role" ON "users_auth" ("role")
    `);

    // Create refresh_tokens table
    await queryRunner.query(`
      CREATE TABLE "refresh_tokens" (
        "id"           UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id"      UUID NOT NULL,
        "token_hash"   VARCHAR(255) NOT NULL,
        "family"       UUID NOT NULL,
        "is_revoked"   BOOLEAN NOT NULL DEFAULT FALSE,
        "expires_at"   TIMESTAMPTZ NOT NULL,
        "ip_address"   INET,
        "user_agent"   TEXT,
        "created_at"   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_refresh_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_refresh_tokens_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "FK_refresh_tokens_user_id"
          FOREIGN KEY ("user_id")
          REFERENCES "users_auth"("id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_refresh_tokens_user_id" ON "refresh_tokens" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_refresh_tokens_family" ON "refresh_tokens" ("family")
    `);

    // Create password_reset_tokens table
    await queryRunner.query(`
      CREATE TABLE "password_reset_tokens" (
        "id"         UUID NOT NULL DEFAULT gen_random_uuid(),
        "user_id"    UUID NOT NULL,
        "otp_hash"   VARCHAR(255) NOT NULL,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "used_at"    TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT "PK_password_reset_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "FK_password_reset_tokens_user_id"
          FOREIGN KEY ("user_id")
          REFERENCES "users_auth"("id")
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_password_reset_tokens_user_id"
        ON "password_reset_tokens" ("user_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "password_reset_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "refresh_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users_auth"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "user_role"`);
  }
}
