import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import type { PersonnelRole } from '../src/personnel/personnel.types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  const password = 'test-password';
  const tokens = new Map<PersonnelRole, string>();
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalEmail = process.env.AUTH_BOOTSTRAP_EMAIL;
  const originalPassword = process.env.AUTH_BOOTSTRAP_PASSWORD;

  beforeAll(async () => {
    delete process.env.DATABASE_URL;
    process.env.AUTH_BOOTSTRAP_EMAIL = 'superadmin@example.com';
    process.env.AUTH_BOOTSTRAP_PASSWORD = password;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();

    const superadminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'superadmin@example.com', password })
      .expect(201);
    const superadminToken = superadminLogin.body.accessToken as string;
    tokens.set('superadmin', superadminToken);

    for (const role of [
      'personnel',
      'field_manager',
      'province_manager',
      'region_manager',
    ] as const) {
      const email = `${role}@example.com`;
      await request(app.getHttpServer())
        .post('/api/personnel')
        .set('Authorization', `Bearer ${superadminToken}`)
        .send({
          fullName: role,
          email,
          initialPassword: password,
          role,
          region: 'Marmara',
          province: 'Istanbul',
          siteId:
            role === 'field_manager' || role === 'personnel'
              ? 'site-1'
              : undefined,
        })
        .expect(201);
      const login = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password })
        .expect(201);
      tokens.set(role, login.body.accessToken as string);
    }
  });

  it('/api/health (GET)', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect((response) => {
        const body: unknown = JSON.parse(response.text);

        expect(body).toMatchObject({
          success: true,
          data: {
            service: 'rotatakip-api',
            status: 'ok',
          },
        });
      });
  });

  it.each([
    ['personnel', 403],
    ['field_manager', 403],
    ['province_manager', 400],
    ['region_manager', 400],
    ['superadmin', 400],
  ] as const)('applies work-order creation access for %s', (role, status) => {
    return request(app.getHttpServer())
      .post('/api/work-orders')
      .set('Authorization', `Bearer ${tokens.get(role)}`)
      .send({})
      .expect(status);
  });

  it.each([
    'personnel',
    'field_manager',
    'province_manager',
    'region_manager',
    'superadmin',
  ] as const)('allows scoped work-order reads for %s', (role) => {
    return request(app.getHttpServer())
      .get('/api/work-orders')
      .set('Authorization', `Bearer ${tokens.get(role)}`)
      .expect(200);
  });

  it.each([
    ['/api/work-orders/not-used/claim', {}],
    ['/api/work-orders/not-used/reapproval/respond', { approved: true }],
  ] as const)('keeps field managers read-only on %s', (path, body) => {
    return request(app.getHttpServer())
      .post(path)
      .set('Authorization', `Bearer ${tokens.get('field_manager')}`)
      .send(body)
      .expect(403);
  });

  it.each([
    ['personnel', 403],
    ['field_manager', 200],
    ['province_manager', 200],
    ['region_manager', 200],
    ['superadmin', 200],
  ] as const)('applies personnel-list access for %s', (role, status) => {
    return request(app.getHttpServer())
      .get('/api/personnel')
      .set('Authorization', `Bearer ${tokens.get(role)}`)
      .expect(status);
  });

  it.each([
    'personnel',
    'field_manager',
    'province_manager',
    'region_manager',
    'superadmin',
  ] as const)('allows scoped vehicle reads for %s', (role) => {
    return request(app.getHttpServer())
      .get('/api/vehicles')
      .set('Authorization', `Bearer ${tokens.get(role)}`)
      .expect(200);
  });

  it.each([
    ['personnel', 403],
    ['field_manager', 403],
    ['province_manager', 403],
    ['region_manager', 400],
    ['superadmin', 400],
  ] as const)('applies vehicle creation access for %s', (role, status) => {
    return request(app.getHttpServer())
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${tokens.get(role)}`)
      .send({})
      .expect(status);
  });

  it.each([
    ['personnel', 403],
    ['field_manager', 403],
    ['province_manager', 403],
    ['region_manager', 403],
  ] as const)(
    'keeps the integration outbox superadmin-only for %s',
    (role, status) => {
      return request(app.getHttpServer())
        .get('/api/integrations/rotachat/outbox')
        .set('Authorization', `Bearer ${tokens.get(role)}`)
        .expect(status);
    },
  );

  afterAll(async () => {
    await app.close();
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
    if (originalEmail === undefined) delete process.env.AUTH_BOOTSTRAP_EMAIL;
    else process.env.AUTH_BOOTSTRAP_EMAIL = originalEmail;
    if (originalPassword === undefined)
      delete process.env.AUTH_BOOTSTRAP_PASSWORD;
    else process.env.AUTH_BOOTSTRAP_PASSWORD = originalPassword;
  });
});
