import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { AppModule } from '../../src/app.module';

const PASSWORD = 'Str0ngPassw0rd!';

/**
 * Tests fonctionnels de l API sur une instance Nest reelle.
 * Necessitent DATABASE_URL (PostgreSQL) et REDIS_URL : sinon la suite est ignoree.
 */
const runSuite = Boolean(process.env.DATABASE_URL && process.env.REDIS_URL);

(runSuite ? describe : describe.skip)('API (e2e)', () => {
  let app: INestApplication;
  let email: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    email = `e2e-${randomUUID()}@example.test`;
  }, 90000);

  afterAll(async () => {
    await app?.close();
  }, 30000);

  it('expose un etat de sante sans authentification', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health/live').expect(200);
    expect(response.body).toMatchObject({ status: 'ok' });
  });

  it('rejette une inscription invalide avec le detail des champs', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'pas-un-email', password: 'court', champInconnu: true })
      .expect(400);

    expect(response.body.statusCode).toBe(400);
    expect(JSON.stringify(response.body)).toContain('message');
  });

  it('inscrit, connecte et renvoie la session courante', async () => {
    const registered = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, name: 'Utilisateur E2E' })
      .expect(201);

    expect(registered.body.user.email).toBe(email);
    expect(registered.body.tokens.accessToken).toBeDefined();
    expect(registered.body.tokens.refreshToken).toBeDefined();
    expect(registered.body.user.passwordHash).toBeUndefined();

    const token = registered.body.tokens.accessToken as string;

    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(me.body.email).toBe(email);
  });

  it('refuse une route protegee sans jeton', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('refuse un mot de passe incorrect', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'MauvaisPassw0rd!' })
      .expect(401);
  });

  it('connecte l utilisateur puis renouvelle la session', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);

    const refreshToken = login.body.tokens.refreshToken as string;
    expect(refreshToken).toBeDefined();

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(200);

    expect(refreshed.body.tokens.accessToken).toBeDefined();
    expect(refreshed.body.tokens.refreshToken).toBeDefined();
    expect(refreshed.body.tokens.refreshToken).not.toBe(refreshToken);
  });

  it('revoque la session a la deconnexion', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);

    const { accessToken, refreshToken } = login.body.tokens as {
      accessToken: string;
      refreshToken: string;
    };

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ refreshToken })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken })
      .expect(401);
  });

  it('applique le controle SSRF a la creation d une cible', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);

    const response = await request(app.getHttpServer())
      .post('/api/v1/targets')
      .set('Authorization', `Bearer ${login.body.tokens.accessToken as string}`)
      .send({
        name: 'Cible interne',
        url: 'http://127.0.0.1:8080/admin',
        type: 'STATIC',
        allowedDomains: ['127.0.0.1'],
      });

    expect([400, 403]).toContain(response.status);
  });
});
