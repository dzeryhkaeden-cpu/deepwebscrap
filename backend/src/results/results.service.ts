import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { assertOwnership } from '../common/utils/access.util';
import { PrismaService } from '../prisma/prisma.service';
import { QueryResultsDto } from './dto/query-results.dto';

export interface ResultRow {
  id: string;
  jobId: string;
  targetId: string;
  url: string;
  contentHash: string;
  data: unknown;
  extractedAt: Date;
  createdAt: Date;
}

export interface ResultInput {
  url: string;
  contentHash: string;
  data: Record<string, unknown>;
}

export interface ResultComparison {
  baseJobId: string;
  compareJobId: string;
  added: number;
  removed: number;
  changed: number;
  unchanged: number;
  samples: {
    added: ResultRow[];
    removed: ResultRow[];
    changed: Array<{ url: string; before: unknown; after: unknown }>;
  };
}

@Injectable()
export class ResultsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Enregistre des resultats en ignorant les doublons (jobId + contentHash). */
  async saveBatch(
    jobId: string,
    targetId: string,
    items: ResultInput[],
  ): Promise<{ inserted: number; duplicates: number }> {
    if (items.length === 0) return { inserted: 0, duplicates: 0 };

    const result = await this.prisma.result.createMany({
      data: items.map((item) => ({
        jobId,
        targetId,
        url: item.url.slice(0, 2048),
        contentHash: item.contentHash,
        data: item.data as Prisma.InputJsonValue,
      })),
      skipDuplicates: true,
    });

    return { inserted: result.count, duplicates: items.length - result.count };
  }

  /** Liste paginee avec recherche plein texte PostgreSQL et filtres avances. */
  async list(actor: AuthenticatedUser, query: QueryResultsDto): Promise<PaginatedResult<ResultRow>> {
    const conditions = this.buildConditions(actor, query);
    const where = Prisma.join(conditions, ' AND ');

    const rows = await this.prisma.$queryRaw<ResultRow[]>`
      SELECT r.id, r."jobId", r."targetId", r.url, r."contentHash", r.data,
             r."extractedAt", r."createdAt"
      FROM "results" r
      JOIN "jobs" j ON j.id = r."jobId"
      WHERE ${where}
      ORDER BY r."createdAt" DESC, r.id DESC
      LIMIT ${query.take} OFFSET ${query.skip}
    `;

    const countRows = await this.prisma.$queryRaw<Array<{ count: bigint }>>`
      SELECT count(*)::bigint AS count
      FROM "results" r
      JOIN "jobs" j ON j.id = r."jobId"
      WHERE ${where}
    `;

    const total = Number(countRows[0]?.count ?? 0);
    return paginated(rows, total, query.page, query.limit);
  }

  async findOne(actor: AuthenticatedUser, id: string): Promise<ResultRow> {
    const rows = await this.prisma.$queryRaw<ResultRow[]>`
      SELECT r.id, r."jobId", r."targetId", r.url, r."contentHash", r.data,
             r."extractedAt", r."createdAt"
      FROM "results" r
      JOIN "jobs" j ON j.id = r."jobId"
      WHERE r.id = ${id}::uuid
        AND (${actor.role === 'ADMIN'} OR j."userId" = ${actor.id}::uuid)
      LIMIT 1
    `;

    if (rows.length === 0) throw new NotFoundException('Resultat introuvable');
    return rows[0];
  }

  /** Parcours par lots (export, analyse) sans charger toute la table en memoire. */
  async *iterate(
    actor: AuthenticatedUser,
    query: QueryResultsDto,
    batchSize = 500,
  ): AsyncGenerator<ResultRow[]> {
    let lastCreatedAt: Date | null = null;
    let lastId: string | null = null;
    const size = Math.min(Math.max(batchSize, 1), 2000);

    for (;;) {
      const conditions = this.buildConditions(actor, query);
      if (lastCreatedAt && lastId) {
        conditions.push(
          Prisma.sql`(r."createdAt", r.id) < (${lastCreatedAt}, ${lastId}::uuid)`,
        );
      }

      const rows = await this.prisma.$queryRaw<ResultRow[]>`
        SELECT r.id, r."jobId", r."targetId", r.url, r."contentHash", r.data,
               r."extractedAt", r."createdAt"
        FROM "results" r
        JOIN "jobs" j ON j.id = r."jobId"
        WHERE ${Prisma.join(conditions, ' AND ')}
        ORDER BY r."createdAt" DESC, r.id DESC
        LIMIT ${size}
      `;

      if (rows.length === 0) return;
      yield rows;

      const last = rows[rows.length - 1];
      lastCreatedAt = last.createdAt;
      lastId = last.id;

      if (rows.length < size) return;
    }
  }

  /** Compare deux collectes : ajouts, suppressions et modifications par URL. */
  async compare(
    actor: AuthenticatedUser,
    baseJobId: string,
    compareJobId: string,
  ): Promise<ResultComparison> {
    if (baseJobId === compareJobId) {
      throw new BadRequestException('Les deux jobs doivent etre differents');
    }

    await this.assertJobAccess(actor, baseJobId);
    await this.assertJobAccess(actor, compareJobId);

    const [baseRows, compareRows] = await Promise.all([
      this.prisma.result.findMany({
        where: { jobId: baseJobId },
        select: { url: true, contentHash: true, data: true },
      }),
      this.prisma.result.findMany({
        where: { jobId: compareJobId },
        select: { id: true, jobId: true, targetId: true, url: true, contentHash: true, data: true, extractedAt: true, createdAt: true },
      }),
    ]);

    const baseByUrl = new Map(baseRows.map((row) => [row.url, row]));
    const compareByUrl = new Map(compareRows.map((row) => [row.url, row]));

    const added: ResultRow[] = [];
    const changed: Array<{ url: string; before: unknown; after: unknown }> = [];

    for (const [url, row] of compareByUrl) {
      const previous = baseByUrl.get(url);
      if (!previous) {
        added.push(row);
      } else if (previous.contentHash !== row.contentHash) {
        changed.push({ url, before: previous.data, after: row.data });
      }
    }

    const removed: ResultRow[] = [];
    for (const [url, row] of baseByUrl) {
      if (!compareByUrl.has(url)) {
        removed.push({
          id: '',
          jobId: baseJobId,
          targetId: '',
          url,
          contentHash: row.contentHash,
          data: row.data,
          extractedAt: new Date(0),
          createdAt: new Date(0),
        });
      }
    }

    const unchanged =
      [...compareByUrl.keys()].filter((url) => {
        const previous = baseByUrl.get(url);
        return previous && previous.contentHash === compareByUrl.get(url)?.contentHash;
      }).length;

    return {
      baseJobId,
      compareJobId,
      added: added.length,
      removed: removed.length,
      changed: changed.length,
      unchanged,
      samples: {
        added: added.slice(0, 100),
        removed: removed.slice(0, 100),
        changed: changed.slice(0, 100),
      },
    };
  }

  private buildConditions(actor: AuthenticatedUser, query: QueryResultsDto): Prisma.Sql[] {
    const conditions: Prisma.Sql[] = [Prisma.sql`r.id IS NOT NULL`];

    if (actor.role !== 'ADMIN') {
      conditions.push(Prisma.sql`j."userId" = ${actor.id}::uuid`);
    }
    if (query.jobId) conditions.push(Prisma.sql`r."jobId" = ${query.jobId}::uuid`);
    if (query.targetId) conditions.push(Prisma.sql`r."targetId" = ${query.targetId}::uuid`);
    if (query.url) conditions.push(Prisma.sql`r.url ILIKE ${`%${query.url}%`}`);
    if (query.from) conditions.push(Prisma.sql`r."createdAt" >= ${new Date(query.from)}`);
    if (query.to) conditions.push(Prisma.sql`r."createdAt" <= ${new Date(query.to)}`);
    if (query.q) {
      conditions.push(
        Prisma.sql`to_tsvector('simple', coalesce(r.url, '') || ' ' || r.data::text) @@ plainto_tsquery('simple', ${query.q})`,
      );
    }

    return conditions;
  }

  private async assertJobAccess(actor: AuthenticatedUser, jobId: string): Promise<void> {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      select: { id: true, userId: true },
    });
    if (!job) throw new NotFoundException(`Job introuvable : ${jobId}`);
    assertOwnership(actor, job.userId, 'job');
  }
}
