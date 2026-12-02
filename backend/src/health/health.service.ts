import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectQueue } from '@nestjs/bullmq';
import { HealthIndicatorResult } from '@nestjs/terminus';
import { Queue } from 'bullmq';
import { MetricsService } from '../common/metrics/metrics.service';
import { RedisService } from '../common/redis/redis.service';
import { SCRAPE_QUEUE } from '../jobs/queue.constants';
import { PrismaService } from '../prisma/prisma.service';

const STARTED_AT = Date.now();

export interface QueueSnapshot {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
  paused: number;
  workers: number;
}

/** Sondes de sante et metriques systeme. */
@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly metrics: MetricsService,
    private readonly config: ConfigService,
    @InjectQueue(SCRAPE_QUEUE) private readonly queue: Queue,
  ) {}

  get uptimeSeconds(): number {
    return Math.floor((Date.now() - STARTED_AT) / 1000);
  }

  async checkDatabase(): Promise<HealthIndicatorResult> {
    const startedAt = Date.now();
    try {
      await this.prisma.ping();
      return { database: { status: 'up', latencyMs: Date.now() - startedAt } };
    } catch (error) {
      return { database: { status: 'down', message: (error as Error).message } };
    }
  }

  async checkRedis(): Promise<HealthIndicatorResult> {
    const startedAt = Date.now();
    try {
      const pong = await this.withTimeout(this.redis.ping(), 1500, 'Redis');
      return pong
        ? { redis: { status: 'up', latencyMs: Date.now() - startedAt } }
        : { redis: { status: 'down', message: 'Reponse inattendue' } };
    } catch (error) {
      return { redis: { status: 'down', message: (error as Error).message } };
    }
  }

  async checkQueue(): Promise<HealthIndicatorResult> {
    try {
      const snapshot = await this.withTimeout(this.queueSnapshot(), 2000, 'File BullMQ');
      const processMode = this.config.get<string>('processMode') ?? 'all';
      const workersExpected = processMode !== 'api';

      if (workersExpected && snapshot.workers === 0) {
        // File accessible mais aucun worker connecte : etat degrade, pas indisponible
        return {
          queue: {
            status: 'up',
            ...snapshot,
            warning: 'Aucun worker de scraping connecte',
          },
        };
      }

      return { queue: { status: 'up', ...snapshot } };
    } catch (error) {
      return { queue: { status: 'down', message: (error as Error).message } };
    }
  }

  /** Borne toute operation externe pour qu'une dependance indisponible ne bloque pas la reponse. */
  private async withTimeout<T>(operation: Promise<T>, timeoutMs: number, label: string): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        operation,
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error(`${label} : delai depasse (${timeoutMs} ms)`)),
            timeoutMs,
          );
          timer.unref?.();
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async queueSnapshot(): Promise<QueueSnapshot> {
    const counts = await this.queue.getJobCounts(
      'waiting',
      'active',
      'completed',
      'failed',
      'delayed',
      'paused',
    );

    let workers = 0;
    try {
      workers = (await this.queue.getWorkers()).length;
    } catch {
      workers = 0;
    }

    return {
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      completed: counts.completed ?? 0,
      failed: counts.failed ?? 0,
      delayed: counts.delayed ?? 0,
      paused: counts.paused ?? 0,
      workers,
    };
  }

  async liveness() {
    return {
      status: 'ok',
      service: 'deepwebscraper-api',
      uptimeSeconds: this.uptimeSeconds,
      timestamp: new Date().toISOString(),
    };
  }

  async summary() {
    const [database, redis, queue] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkQueue(),
    ]);

    const memory = process.memoryUsage();
    const jobsByStatus = await this.prisma.job
      .groupBy({ by: ['status'], _count: { _all: true } })
      .catch(() => []);

    return {
      status:
        database.database.status === 'up' && redis.redis.status === 'up' ? 'ok' : 'degraded',
      processMode: this.config.get<string>('processMode') ?? 'all',
      uptimeSeconds: this.uptimeSeconds,
      memory: {
        rssMb: Math.round(memory.rss / 1024 / 1024),
        heapUsedMb: Math.round(memory.heapUsed / 1024 / 1024),
      },
      database,
      redis,
      queue,
      jobs: Object.fromEntries(
        jobsByStatus.map((row) => [row.status, row._count._all]),
      ),
      timestamp: new Date().toISOString(),
    };
  }

  /** Metriques au format Prometheus, en incluant les compteurs de file. */
  async metricsText(): Promise<string> {
    try {
      const snapshot = await this.withTimeout(this.queueSnapshot(), 2000, 'File BullMQ');
      const labels = (extra: Record<string, string>) => extra;

      for (const [key, value] of Object.entries(snapshot)) {
        this.metrics.set(
          `dws_queue_${key}`,
          value,
          labels({ queue: SCRAPE_QUEUE }),
          `File BullMQ : ${key}`,
        );
      }

      const totals = await this.prisma.job.groupBy({
        by: ['status'],
        _count: { _all: true },
      });
      for (const row of totals) {
        this.metrics.set(
          'dws_jobs_total',
          row._count._all,
          { status: row.status },
          'Nombre de jobs par statut',
        );
      }

      const results = await this.prisma.result.count();
      this.metrics.set('dws_results_total', results, {}, 'Nombre de resultats stockes');

      const clients = await this.prisma.session.count({
        where: { revokedAt: null, expiresAt: { gt: new Date() } },
      });
      this.metrics.set('dws_active_sessions', clients, {}, 'Sessions actives');
    } catch (error) {
      this.logger.debug(`Metriques partielles : ${(error as Error).message}`);
    }

    return this.metrics.render();
  }
}
