import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job as BullJob, Worker } from 'bullmq';
import { RedisService } from '../common/redis/redis.service';
import { SCRAPE_QUEUE } from '../jobs/queue.constants';
import { ScraperService } from './scraper.service';

/**
 * Worker BullMQ isole (PROCESS_MODE=worker ou all).
 * Chaque message ne transporte que l'identifiant du job persiste en base.
 */
@Injectable()
export class ScraperWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ScraperWorkerService.name);
  private worker: Worker | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly redis: RedisService,
    private readonly scraper: ScraperService,
  ) {}

  onModuleInit(): void {
    const mode = this.config.get<string>('processMode') ?? 'all';
    if (mode !== 'worker' && mode !== 'all') {
      this.logger.log('Workers de scraping desactives (PROCESS_MODE=api)');
      return;
    }

    const concurrency = Math.max(1, this.config.get<number>('scraper.workerConcurrency') ?? 2);

    this.worker = new Worker(
      SCRAPE_QUEUE,
      async (job: BullJob<{ jobId: string }>) => {
        const jobId = job.data?.jobId;
        if (!jobId) throw new Error('Message BullMQ sans jobId');
        await this.scraper.run(jobId);
      },
      {
        connection: this.redis.bullConnection,
        concurrency,
        lockDuration: 60_000,
        stalledInterval: 30_000,
        maxStalledCount: 2,
      },
    );

    this.worker.on('completed', (job) => {
      this.logger.log(`Job de file ${job.id} traite (id metier : ${job.data?.jobId})`);
    });

    this.worker.on('failed', (job, error) => {
      this.logger.error(
        `Job de file ${job?.id} en erreur (id metier : ${job?.data?.jobId}) : ${error.message}`,
      );
    });

    this.worker.on('error', (error) => {
      this.logger.error(`Erreur du worker BullMQ : ${error.message}`);
    });

    this.logger.log(`Worker de scraping demarre (concurrence ${concurrency})`);
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close().catch(() => undefined);
    this.worker = null;
  }

  isRunning(): boolean {
    return this.worker !== null;
  }
}
