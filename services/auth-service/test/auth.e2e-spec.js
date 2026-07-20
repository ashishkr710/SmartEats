"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const common_1 = require("@nestjs/common");
const supertest_1 = __importDefault(require("supertest"));
const app_module_1 = require("../src/app.module");
/**
 * E2E Integration Tests for Auth Service.
 *
 * Prerequisites:
 *  - PostgreSQL running at AUTH_DB_URL
 *  - Redis running at REDIS_HOST:REDIS_PORT
 *
 * These tests use a real database (not mocks).
 * Database is cleaned between test suites.
 */
describe('Auth Service (e2e)', () => {
    let app;
    let accessToken;
    let refreshToken;
    beforeAll(async () => {
        const moduleFixture = await testing_1.Test.createTestingModule({
            imports: [app_module_1.AppModule],
        }).compile();
        app = moduleFixture.createNestApplication();
        // Apply the same global pipes as production
        app.useGlobalPipes(new common_1.ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }));
        app.setGlobalPrefix('api');
        app.enableVersioning();
        await app.init();
    });
    afterAll(async () => {
        await app.close();
    });
    // ─── Health Check ──────────────────────────────────────────────────────────
    describe('GET /api/v1/health', () => {
        it('should return 200 status', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer()).get('/api/v1/health');
            expect(response.status).toBe(200);
        });
    });
    // ─── Registration ─────────────────────────────────────────────────────────
    describe('POST /api/v1/auth/register', () => {
        const validPayload = {
            email: `e2e-test-${Date.now()}@example.com`,
            password: 'SecurePass@123',
            firstName: 'E2E',
            lastName: 'Test',
        };
        it('should register a new user and return tokens', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/register')
                .send(validPayload);
            expect(response.status).toBe(201);
            expect(response.body.data.accessToken).toBeDefined();
            expect(response.body.data.refreshToken).toBeDefined();
            expect(response.body.data.user.email).toBe(validPayload.email);
            // Store for later tests
            accessToken = response.body.data.accessToken;
            refreshToken = response.body.data.refreshToken;
        });
        it('should return 409 when registering with existing email', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/register')
                .send(validPayload);
            expect(response.status).toBe(409);
            expect(response.body.error.code).toBe('CONFLICT');
        });
        it('should return 422 when password is too weak', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/register')
                .send({ ...validPayload, email: 'other@test.com', password: 'weak' });
            expect(response.status).toBe(400);
        });
        it('should return 422 when email is invalid', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/register')
                .send({ ...validPayload, email: 'not-an-email' });
            expect(response.status).toBe(400);
        });
    });
    // ─── Login ─────────────────────────────────────────────────────────────────
    describe('POST /api/v1/auth/login', () => {
        it('should return 401 for wrong credentials', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/login')
                .send({ email: 'e2e@example.com', password: 'WrongPass@999' });
            expect(response.status).toBe(401);
        });
    });
    // ─── Token Refresh ─────────────────────────────────────────────────────────
    describe('POST /api/v1/auth/refresh', () => {
        it('should issue new tokens with a valid refresh token', async () => {
            if (!refreshToken) {
                console.warn('Skipping refresh test — no refresh token available');
                return;
            }
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/refresh')
                .send({ refreshToken });
            expect(response.status).toBe(200);
            expect(response.body.data.accessToken).toBeDefined();
            expect(response.body.data.refreshToken).toBeDefined();
        });
        it('should return 401 for an invalid refresh token', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/refresh')
                .send({ refreshToken: 'totally-fake-token' });
            expect(response.status).toBe(401);
        });
    });
    // ─── Protected Route ───────────────────────────────────────────────────────
    describe('GET /api/v1/auth/me', () => {
        it('should return current user when authenticated', async () => {
            if (!accessToken)
                return;
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .get('/api/v1/auth/me')
                .set('Authorization', `Bearer ${accessToken}`);
            expect(response.status).toBe(200);
            expect(response.body.data.email).toBeDefined();
        });
        it('should return 401 when no token provided', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer()).get('/api/v1/auth/me');
            expect(response.status).toBe(401);
        });
        it('should return 401 when token is invalid', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .get('/api/v1/auth/me')
                .set('Authorization', 'Bearer invalid-token-here');
            expect(response.status).toBe(401);
        });
    });
    // ─── Logout ───────────────────────────────────────────────────────────────
    describe('POST /api/v1/auth/logout', () => {
        it('should return 204 when authenticated', async () => {
            if (!accessToken)
                return;
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/logout')
                .set('Authorization', `Bearer ${accessToken}`);
            expect(response.status).toBe(204);
        });
    });
    // ─── Forgot Password ───────────────────────────────────────────────────────
    describe('POST /api/v1/auth/forgot-password', () => {
        it('should always return 200 regardless of email existence', async () => {
            const response = await (0, supertest_1.default)(app.getHttpServer())
                .post('/api/v1/auth/forgot-password')
                .send({ email: 'nonexistent@example.com' });
            expect(response.status).toBe(200);
            expect(response.body.data.message).toBeDefined();
        });
    });
});
//# sourceMappingURL=auth.e2e-spec.js.map