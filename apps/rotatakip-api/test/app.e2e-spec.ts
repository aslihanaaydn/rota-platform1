import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import type { PersonnelRole } from '../src/personnel/personnel.types';
import { AppModule } from './../src/app.module';
import { disableAuthenticatedResponseCaching } from '../src/configure-http-caching';
import { configureSwagger } from '../src/configure-swagger';

function readAccessToken(responseText: string): string {
  const body: unknown = JSON.parse(responseText);
  if (
    !body ||
    typeof body !== 'object' ||
    !('accessToken' in body) ||
    typeof body.accessToken !== 'string'
  ) {
    throw new Error('Login response did not include an access token.');
  }
  return body.accessToken;
}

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
    disableAuthenticatedResponseCaching(app);
    app.setGlobalPrefix('api');
    configureSwagger(app, 'api');
    await app.init();

    const superadminLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'superadmin@example.com', password })
      .expect(201);
    const superadminToken = readAccessToken(superadminLogin.text);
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
      tokens.set(role, readAccessToken(login.text));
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

  it('/api/docs and OpenAPI document are visible by default', async () => {
    await request(app.getHttpServer()).get('/api/docs').expect(200);
    await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200)
      .expect((response) => {
        const body = JSON.parse(response.text) as {
          info?: { title?: string };
          paths?: Record<string, unknown>;
        };

        expect(body.info?.title).toBe('RotaTakip API');
        expect(body.paths).toHaveProperty('/api/health');
        expect(body.paths).toHaveProperty('/api/work-orders');
      });
  });

  it('does not cache authenticated operational responses', async () => {
    const first = await request(app.getHttpServer())
      .get('/api/work-orders')
      .set('Authorization', `Bearer ${tokens.get('personnel')}`)
      .expect(200)
      .expect('Cache-Control', 'no-store');

    expect(first.headers.etag).toBeUndefined();
    await request(app.getHttpServer())
      .get('/api/work-orders')
      .set('Authorization', `Bearer ${tokens.get('personnel')}`)
      .set('If-None-Match', 'W/"stale-client-cache"')
      .expect(200);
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
    ['personnel', 200],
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

  it('limits a personnel list response to the authenticated profile', () => {
    return request(app.getHttpServer())
      .get('/api/personnel')
      .set('Authorization', `Bearer ${tokens.get('personnel')}`)
      .expect(200)
      .expect((response) => {
        const body: unknown = JSON.parse(response.text);
        expect(body).toHaveLength(1);
        expect(body).toEqual([
          expect.objectContaining({ email: 'personnel@example.com' }),
        ]);
      });
  });

  it('requires a reason for manager vehicle release and exposes its audit history', async () => {
    const vehicle = await request(app.getHttpServer())
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${tokens.get('superadmin')}`)
      .send({
        plate: '34 E2E 001',
        model: 'E2E Vehicle',
        region: 'Marmara',
        province: 'Istanbul',
      })
      .expect(201);
    const vehicleBody: unknown = JSON.parse(vehicle.text);
    if (
      !vehicleBody ||
      typeof vehicleBody !== 'object' ||
      !('id' in vehicleBody) ||
      typeof vehicleBody.id !== 'string'
    ) {
      throw new Error('Vehicle creation response did not include an id.');
    }
    const vehicleId = vehicleBody.id;

    await request(app.getHttpServer())
      .post(`/api/vehicles/${vehicleId}/assign`)
      .set('Authorization', `Bearer ${tokens.get('province_manager')}`)
      .send({ personnelId: 'e2e-personnel', workOrderId: 'e2e-work-order' })
      .expect(201);
    await request(app.getHttpServer())
      .post(`/api/vehicles/${vehicleId}/release`)
      .set('Authorization', `Bearer ${tokens.get('province_manager')}`)
      .send({})
      .expect(400);
    await request(app.getHttpServer())
      .post(`/api/vehicles/${vehicleId}/release`)
      .set('Authorization', `Bearer ${tokens.get('province_manager')}`)
      .send({ reason: 'Araç acil görev için yeniden planlandı.' })
      .expect(201)
      .expect((response) => {
        const body: unknown = JSON.parse(response.text);
        expect(body).toEqual(expect.objectContaining({ status: 'available' }));
      });
    await request(app.getHttpServer())
      .get(`/api/vehicles/${vehicleId}/assignments`)
      .set('Authorization', `Bearer ${tokens.get('province_manager')}`)
      .expect(200)
      .expect((response) => {
        const body: unknown = JSON.parse(response.text);
        expect(body).toEqual([
          expect.objectContaining({
            releaseReason: 'forced',
            releaseNote: 'Araç acil görev için yeniden planlandı.',
            releasedByRole: 'province_manager',
          }),
        ]);
      });
  });

  it('allows scoped vehicle edits only for region managers and above', async () => {
    const vehicle = await request(app.getHttpServer())
      .post('/api/vehicles')
      .set('Authorization', `Bearer ${tokens.get('superadmin')}`)
      .send({
        plate: '34 E2E 002',
        model: 'Original model',
        region: 'Marmara',
        province: 'Istanbul',
      })
      .expect(201);
    const vehicleBody = JSON.parse(vehicle.text) as { id: string };

    await request(app.getHttpServer())
      .patch(`/api/vehicles/${vehicleBody.id}`)
      .set('Authorization', `Bearer ${tokens.get('province_manager')}`)
      .send({ model: 'Forbidden model' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/vehicles/${vehicleBody.id}`)
      .set('Authorization', `Bearer ${tokens.get('region_manager')}`)
      .send({ model: 'Updated model' })
      .expect(200)
      .expect((response) => {
        const body: unknown = JSON.parse(response.text);
        expect(body).toEqual(
          expect.objectContaining({ model: 'Updated model' }),
        );
      });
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
