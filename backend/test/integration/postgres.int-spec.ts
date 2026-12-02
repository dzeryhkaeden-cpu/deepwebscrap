import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';

/**
 * Tests d integration PostgreSQL : schema, contraintes, cascades et index.
 * Necessitent DATABASE_URL avec les migrations appliquees
 * (npx prisma migrate deploy) : sinon la suite est ignoree.
 */
const runSuite = Boolean(process.env.DATABASE_URL);

(runSuite ? describe : describe.skip)('PostgreSQL (integration)', () => {
  const prisma = new PrismaClient();
  const suffix = randomUUID();
  const email = `int-${suffix}@example.test`;
  let userId: string;

  beforeAll(async () => {
    await prisma.$connect();

    const user = await prisma.user.create({
      data: { email, passwordHash: 'hash-de-test', name: 'Integration', role: 'ADMIN' },
      select: { id: true },
    });
    userId = user.id;
  }, 30000);

  afterAll(async () => {
    if (userId) {
      await prisma.user.delete({ where: { id: userId } }).catch(() => undefined);
    }
    await prisma.$disconnect();
  }, 30000);

  it('cree la chaine cible -> extracteur -> job -> resultats', async () => {
    const target = await prisma.target.create({
      data: {
        userId,
        name: 'Boutique',
        url: 'https://boutique.example.test',
        type: 'DYNAMIC',
        allowedDomains: ['boutique.example.test'],
      },
    });

    const extractor = await prisma.extractor.create({
      data: {
        userId,
        targetId: target.id,
        name: 'Produits',
        rules: {
          create: [
            { field: 'titre', type: 'CSS', selector: 'h1.titre', isRequired: true, order: 0 },
            { field: 'prix', type: 'CSS', selector: '.prix', order: 1 },
          ],
        },
      },
      include: { rules: true },
    });

    expect(extractor.rules).toHaveLength(2);

    const job = await prisma.job.create({
      data: {
        userId,
        targetId: target.id,
        extractorId: extractor.id,
        name: 'Job initial',
        status: 'RUNNING',
        startedAt: new Date(),
      },
    });

    const created = await prisma.result.createMany({
      data: [
        { jobId: job.id, targetId: target.id, url: 'https://boutique.example.test/a', contentHash: 'a', data: { titre: 'Ordinateur portable' } },
        { jobId: job.id, targetId: target.id, url: 'https://boutique.example.test/b', contentHash: 'b', data: { titre: 'B' } },
        { jobId: job.id, targetId: target.id, url: 'https://boutique.example.test/a', contentHash: 'a', data: { titre: 'Ordinateur portable' } },
      ],
      skipDuplicates: true,
    });

    expect(created.count).toBe(2);
  }, 30000);

  it('refuse deux regles avec le meme champ dans un extracteur', async () => {
    const extractor = await prisma.extractor.findFirstOrThrow({ where: { userId } });

    await expect(
      prisma.extractorRule.create({
        data: { extractorId: extractor.id, field: 'titre', type: 'CSS', selector: 'h2' },
      }),
    ).rejects.toThrow();
  });

  it('recherche en plein texte dans les resultats', async () => {
    const rows = await prisma.$queryRaw<Array<{ total: bigint }>>`
      SELECT count(*)::bigint AS total
      FROM "results"
      WHERE to_tsvector('simple', coalesce("url", '') || ' ' || "data"::text)
            @@ plainto_tsquery('simple', 'ordinateur')
    `;

    expect(Number(rows[0].total)).toBeGreaterThan(0);
  });

  it('supprime les resultats et journaux en cascade avec le job', async () => {
    const job = await prisma.job.findFirstOrThrow({ where: { userId } });

    await prisma.jobLog.create({
      data: { jobId: job.id, level: 'INFO', message: 'Demarrage' },
    });

    await prisma.job.delete({ where: { id: job.id } });

    expect(await prisma.result.count({ where: { jobId: job.id } })).toBe(0);
    expect(await prisma.jobLog.count({ where: { jobId: job.id } })).toBe(0);
  });

  it('applique le soft delete sans supprimer la ligne', async () => {
    const target = await prisma.target.findFirstOrThrow({ where: { userId } });

    const deleted = await prisma.target.update({
      where: { id: target.id },
      data: { deletedAt: new Date(), isActive: false },
    });

    expect(deleted.deletedAt).toBeInstanceOf(Date);

    const visible = await prisma.target.findMany({ where: { userId, deletedAt: null } });
    expect(visible).toHaveLength(0);

    const all = await prisma.target.findMany({ where: { userId } });
    expect(all).toHaveLength(1);
  });

  it('installe les index de recherche et de parcours', async () => {
    const indexes = await prisma.$queryRaw<Array<{ indexname: string }>>`
      SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()
    `;
    const names = indexes.map((row) => row.indexname);

    expect(names).toContain('results_fts_idx');
    expect(names).toContain('results_job_created_idx');
    expect(names).toContain('jobs_schedule_finished_idx');
  });
});
