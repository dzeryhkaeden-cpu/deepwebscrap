import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/prisma/prisma.service';

// Le site de test est servi en local : le drapeau reserve au developpement
// autorise les reseaux prives pour le client HTTP et pour Chromium.
process.env.SCRAPER_ALLOW_PRIVATE_NETWORKS = 'true';
process.env.SCRAPER_TIMEOUT_MS = '20000';

const PASSWORD = 'Str0ngPassw0rd!';
const JOB_TIMEOUT_MS = 90_000;
const TERMINAL_STATUSES = ['COMPLETED', 'FAILED', 'CANCELLED'];

/**
 * Job de scraping complet : API -> file BullMQ -> worker -> fetch (statique et
 * Playwright) -> extraction -> PostgreSQL -> API resultats -> export CSV.
 * Necessite DATABASE_URL et REDIS_URL, sinon la suite est ignoree.
 */
const runSuite = Boolean(process.env.DATABASE_URL && process.env.REDIS_URL);

const PAGE_ONE = [
  { title: 'Ordinateur portable', price: '1299.90' },
  { title: 'Clavier mecanique', price: '89.50' },
  { title: 'Ecran 27 pouces', price: '249.00' },
];
const PAGE_TWO = [
  { title: 'Souris sans fil', price: '39.90' },
  { title: 'Casque audio', price: '159.00' },
];
const DYNAMIC_TITLES = ['Produit dynamique 1', 'Produit dynamique 2'];

const itemHtml = (title: string, price: string, index: number): string =>
  `<article class="item">
     <h2 class="title">${title}</h2>
     <span class="price" data-price="${price}">${price} EUR</span>
     <a class="detail" href="/detail/${index}">Detail</a>
   </article>`;

const pageHtml = (items: typeof PAGE_ONE, next: string | null): string =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Catalogue</title></head>
   <body>
     <main id="catalogue">
       ${items.map((item, index) => itemHtml(item.title, item.price, index + 1)).join('\n')}
       ${next ? `<a class="next" href="${next}">Suivant</a>` : ''}
     </main>
   </body></html>`;

const dynamicHtml = (): string =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Vitrine dynamique</title></head>
   <body>
     <div id="app"></div>
     <script>
       document.addEventListener('DOMContentLoaded', function () {
         setTimeout(function () {
           document.getElementById('app').innerHTML = ${JSON.stringify(
             DYNAMIC_TITLES.map((title, index) => itemHtml(title, '10.00', index + 1)).join(''),
           )};
         }, 50);
       });
     </script>
   </body></html>`;

(runSuite ? describe : describe.skip)('Job de scraping de bout en bout', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: Server;
  let baseUrl: string;
  let token: string;
  let email: string;

  const auth = (requestBuilder: request.Test): request.Test =>
    requestBuilder.set('Authorization', `Bearer ${token}`);

  const startSite = async (): Promise<void> => {
    server = createServer((req: IncomingMessage, res: ServerResponse) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const send = (status: number, contentType: string, body: string): void => {
        res.writeHead(status, { 'content-type': contentType });
        res.end(body);
      };

      if (url.pathname === '/robots.txt') {
        return send(200, 'text/plain', 'User-agent: *\nAllow: /\n');
      }
      if (url.pathname === '/') {
        return url.searchParams.get('page') === '2'
          ? send(200, 'text/html; charset=utf-8', pageHtml(PAGE_TWO, null))
          : send(200, 'text/html; charset=utf-8', pageHtml(PAGE_ONE, '/?page=2'));
      }
      if (url.pathname === '/dynamic') {
        return send(200, 'text/html; charset=utf-8', dynamicHtml());
      }
      if (url.pathname.startsWith('/detail/')) {
        return send(
          200,
          'text/html; charset=utf-8',
          `<!doctype html><html><body><h1 class="detail-title">Detail ${url.pathname}</h1></body></html>`,
        );
      }
      return send(404, 'text/plain', 'introuvable');
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  };

  const createTarget = async (payload: Record<string, unknown>): Promise<string> => {
    const created = await auth(request(app.getHttpServer()).post('/api/v1/targets'))
      .send({
        allowedDomains: ['127.0.0.1'],
        maxDepth: 1,
        maxPages: 10,
        requestDelayMs: 0,
        ...payload,
      })
      .expect(201);

    return created.body.id as string;
  };

  const createExtractor = async (payload: Record<string, unknown>): Promise<string> => {
    const created = await auth(request(app.getHttpServer()).post('/api/v1/extractors'))
      .send(payload)
      .expect(201);

    return created.body.id as string;
  };

  const createJob = async (targetId: string, extractorId: string): Promise<string> => {
    const created = await auth(request(app.getHttpServer()).post('/api/v1/jobs'))
      .send({ targetId, extractorId })
      .expect(201);

    return created.body.id as string;
  };

  const waitForJob = async (jobId: string) => {
    const deadline = Date.now() + JOB_TIMEOUT_MS;

    while (Date.now() < deadline) {
      const response = await auth(
        request(app.getHttpServer()).get(`/api/v1/jobs/${jobId}`),
      ).expect(200);

      if (TERMINAL_STATUSES.includes(response.body.status)) return response.body;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    throw new Error(`Le job ${jobId} n a pas termine dans le delai imparti`);
  };

  beforeAll(async () => {
    await startSite();

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);

    email = `scrape-${randomUUID()}@example.test`;
    const registered = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: PASSWORD, name: 'Test scraping' })
      .expect(201);

    await prisma.user.update({
      where: { id: registered.body.user.id as string },
      data: { role: 'ANALYST' },
    });

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);

    token = login.body.tokens.accessToken as string;
  }, 90000);

  afterAll(async () => {
    await app?.close();
    await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
    await prisma?.$disconnect().catch(() => undefined);
  }, 60000);

  it('scrape un site statique pagine et enregistre les resultats', async () => {
    const targetId = await createTarget({ name: 'Catalogue statique', url: `${baseUrl}/`, type: 'STATIC' });

    const extractorId = await createExtractor({
      name: 'Articles du catalogue',
      targetId,
      config: {
        itemSelector: '.item',
        dedupeFields: ['title'],
        pagination: { nextSelector: 'a.next', maxPages: 5 },
      },
      rules: [
        {
          field: 'title',
          type: 'CSS',
          selector: '.item .title',
          transformations: [{ type: 'trim' }],
          isRequired: true,
        },
        {
          field: 'price',
          type: 'CSS',
          selector: '.item .price',
          attribute: 'data-price',
          validation: { type: 'number' },
          isRequired: true,
        },
        {
          field: 'link',
          type: 'CSS',
          selector: 'a.detail',
          attribute: 'href',
          validation: { type: 'url' },
        },
      ],
    });

    const jobId = await createJob(targetId, extractorId);
    const job = await waitForJob(jobId);

    expect(job.status).toBe('COMPLETED');
    expect(job.pagesScraped).toBe(2);
    expect(job.itemsScraped).toBe(5);
    expect(job.progress).toBe(100);

    const results = await auth(
      request(app.getHttpServer()).get('/api/v1/results').query({ jobId, limit: 50 }),
    ).expect(200);

    expect(results.body.meta.total).toBe(5);

    const rows = (results.body.data as Array<{ url: string; data: Record<string, unknown> }>).map(
      (row) => row.data,
    );
    const titles = rows.map((row) => row.title);
    expect(titles).toEqual(
      expect.arrayContaining([...PAGE_ONE, ...PAGE_TWO].map((item) => item.title)),
    );

    const laptop = rows.find((row) => row.title === 'Ordinateur portable');
    expect(laptop?.price).toBeCloseTo(1299.9);
    expect(String(laptop?.link)).toBe(`${baseUrl}/detail/1`);

    const exported = await auth(
      request(app.getHttpServer())
        .get('/api/v1/results/export')
        .query({ jobId, format: 'csv' }),
    ).expect(200);

    expect(exported.headers['content-type']).toContain('text/csv');
    expect(exported.text).toContain('Ordinateur portable');
    expect(exported.text).toContain('Casque audio');
  }, JOB_TIMEOUT_MS + 30000);

  it('rend une page JavaScript avec Chromium et extrait son contenu', async () => {
    const targetId = await createTarget({
      name: 'Vitrine dynamique',
      url: `${baseUrl}/dynamic`,
      type: 'DYNAMIC',
    });

    const extractorId = await createExtractor({
      name: 'Produits rendus cote client',
      targetId,
      config: {
        itemSelector: '.item',
        dedupeFields: ['title'],
        dynamic: true,
        waitFor: { selector: '.item', timeoutMs: 15000 },
      },
      rules: [
        {
          field: 'title',
          type: 'CSS',
          selector: '.item .title',
          transformations: [{ type: 'trim' }],
          isRequired: true,
        },
      ],
    });

    const jobId = await createJob(targetId, extractorId);
    const job = await waitForJob(jobId);

    expect(job.status).toBe('COMPLETED');
    expect(job.itemsScraped).toBe(DYNAMIC_TITLES.length);

    const results = await auth(
      request(app.getHttpServer()).get('/api/v1/results').query({ jobId, limit: 50 }),
    ).expect(200);

    const titles = (results.body.data as Array<{ data: { title?: string } }>).map(
      (row) => row.data.title,
    );
    expect(titles.sort()).toEqual([...DYNAMIC_TITLES].sort());
  }, JOB_TIMEOUT_MS + 30000);
});
