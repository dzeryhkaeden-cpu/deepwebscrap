import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  Extractor,
  ExtractorRule,
  Job,
  JobPriority,
  JobStatus,
  LogLevel,
  Prisma,
  Target,
} from '@prisma/client';
import { Queue } from 'bullmq';
import { AuditService } from '../audit/audit.service';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import type { AuthenticatedUser, RequestMetadata } from '../common/types/authenticated-user';
import { assertOwnership } from '../common/utils/access.util';
import { PrismaService } from '../prisma/prisma.service';
import { REALTIME_EVENTS, RealtimeService } from '../gateway/realtime.service';
import { JobControlService } from './job-control.service';
import { JOB_EVENTS } from './jobs.events';
import { PRIORITY_MAP, SCRAPE_JOB_NAME, SCRAPE_QUEUE } from './queue.constants';
import { CreateJobDto } from './dto/create-job.dto';
import { QueryJobLogsDto } from './dto/query-job-logs.dto';
import { QueryJobsDto } from './dto/query-jobs.dto';

export type JobExecutionContext = Job & {
  target: Target;
  extractor: Extractor & { rules: ExtractorRule[] };
};

export type JobWithRelations = Job & {
  target: Pick<Target, 'id' | 'name' | 'url' | 'type'>;
  extractor: Pick<Extractor, 'id' | 'name'>;
};

const ACTIVE_STATUSES: JobStatus[] = [JobStatus.QUEUED, JobStatus.RUNNING, JobStatus.PAUSED];
const TERMINAL_STATUSES: JobStatus[] = [
  JobStatus.COMPLETED,
  JobStatus.FAILED,
  JobStatus.CANCELLED,
];
const RETRYABLE_STATUSES: JobStatus[] = [JobStatus.FAILED, JobStatus.CANCELLED];

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly realtime: RealtimeService,
    private readonly control: JobControlService,
    private readonly events: EventEmitter2,
    @InjectQueue(SCRAPE_QUEUE) private readonly queue: Queue,
  ) {}

  async create(
    actor: AuthenticatedUser,
    dto: CreateJobDto,
    meta: RequestMetadata = {},
    options: { scheduleId?: string } = {},
  ): Promise<JobWithRelations> {
    const target = await this.prisma.target.findFirst({
      where: { id: dto.targetId, deletedAt: null },
      select: { id: true, name: true, userId: true, maxPages: true, maxDepth: true, isActive: true },
    });
    if (!target) throw new NotFoundException('Cible introuvable');
    assertOwnership(actor, target.userId, 'cible');
    if (!target.isActive) throw new ConflictException('La cible est desactivee');

    const extractor = await this.prisma.extractor.findFirst({
      where: { id: dto.extractorId, deletedAt: null },
      select: { id: true, name: true, userId: true, targetId: true, isActive: true },
    });
    if (!extractor) throw new NotFoundException('Extracteur introuvable');
    assertOwnership(actor, extractor.userId, 'extracteur');
    if (!extractor.isActive) throw new ConflictException('L extracteur est desactive');
    if (extractor.targetId && extractor.targetId !== target.id) {
      throw new ConflictException('L extracteur n est pas associe a cette cible');
    }

    if (dto.proxyId) {
      const proxy = await this.prisma.proxy.findFirst({
        where: { id: dto.proxyId, deletedAt: null, isActive: true },
        select: { id: true, userId: true },
      });
      if (!proxy) throw new NotFoundException('Proxy introuvable ou inactif');
      if (proxy.userId && proxy.userId !== actor.id && actor.role !== 'ADMIN') {
        throw new ForbiddenException('Acces refuse a ce proxy');
      }
    }

    await this.assertJobQuota(actor.id);

    const maxPages = Math.min(
      dto.maxPages ?? target.maxPages,
      target.maxPages,
      actor.role === 'ADMIN' ? Number.MAX_SAFE_INTEGER : 100000,
    );

    const job = await this.prisma.job.create({
      data: {
        userId: actor.id,
        targetId: target.id,
        extractorId: extractor.id,
        proxyId: dto.proxyId ?? null,
        scheduleId: options.scheduleId ?? null,
        name: dto.name ?? `${target.name} - ${extractor.name}`,
        priority: dto.priority ?? JobPriority.NORMAL,
        maxPages,
        maxDepth: Math.min(dto.maxDepth ?? target.maxDepth, target.maxDepth),
        scheduledFor: dto.scheduledFor ? new Date(dto.scheduledFor) : null,
        status: JobStatus.QUEUED,
      },
      include: {
        target: { select: { id: true, name: true, url: true, type: true } },
        extractor: { select: { id: true, name: true } },
      },
    });

    await this.enqueue(job);

    await this.audit.record({
      userId: actor.id,
      action: 'job.create',
      resource: 'job',
      resourceId: job.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { targetId: target.id, extractorId: extractor.id, priority: job.priority },
    });

    this.emitStatus(job, 'Job cree et mis en file');
    return job;
  }

  async list(actor: AuthenticatedUser, query: QueryJobsDto): Promise<PaginatedResult<JobWithRelations>> {
    const where: Prisma.JobWhereInput = {};

    if (actor.role !== 'ADMIN') where.userId = actor.id;
    if (query.status) where.status = query.status;
    if (query.targetId) where.targetId = query.targetId;
    if (query.extractorId) where.extractorId = query.extractorId;
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        include: {
          target: { select: { id: true, name: true, url: true, type: true } },
          extractor: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.job.count({ where }),
    ]);

    return paginated(data, total, query.page, query.limit);
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        target: { select: { id: true, name: true, url: true, type: true } },
        extractor: { select: { id: true, name: true } },
        _count: { select: { results: true, logs: true } },
      },
    });
    if (!job) throw new NotFoundException('Job introuvable');
    assertOwnership(actor, job.userId, 'job');

    const lastLogs = await this.prisma.jobLog.findMany({
      where: { jobId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return { ...job, lastLogs: lastLogs.reverse() };
  }

  async logs(actor: AuthenticatedUser, id: string, query: QueryJobLogsDto) {
    await this.getJobForActor(actor, id);

    const where: Prisma.JobLogWhereInput = { jobId: id };
    if (query.level) where.level = query.level;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.jobLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.jobLog.count({ where }),
    ]);

    return paginated(data, total, query.page, query.limit);
  }

  async start(actor: AuthenticatedUser, id: string, meta: RequestMetadata = {}) {
    const job = await this.getJobForActor(actor, id);

    if (job.status === JobStatus.RUNNING) {
      throw new ConflictException('Le job est deja en cours d execution');
    }
    if (job.status === JobStatus.PAUSED) {
      return this.resume(actor, id, meta);
    }
    if (job.status !== JobStatus.QUEUED) {
      throw new ConflictException(
        `Impossible de demarrer un job au statut ${job.status}. Utilisez /retry.`,
      );
    }

    await this.assertConcurrencyQuota(job.userId);
    await this.enqueue(job);

    await this.audit.record({
      userId: actor.id,
      action: 'job.start',
      resource: 'job',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    const updated = await this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.QUEUED, scheduledFor: null },
    });
    this.emitStatus(updated, 'Job demarre');
    return updated;
  }

  async pause(actor: AuthenticatedUser, id: string, meta: RequestMetadata = {}) {
    const job = await this.getJobForActor(actor, id);

    if (job.status !== JobStatus.RUNNING && job.status !== JobStatus.QUEUED) {
      throw new ConflictException(`Impossible de mettre en pause un job au statut ${job.status}`);
    }

    await this.control.pause(id);

    // Si le job n'a pas encore ete pris par un worker, on le retire de la file
    if (job.status === JobStatus.QUEUED) {
      await this.removeQueuedJob(job);
    }

    const updated = await this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.PAUSED },
    });

    await this.prisma.jobLog.create({
      data: { jobId: id, level: LogLevel.INFO, message: 'Job mis en pause par un utilisateur' },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'job.pause',
      resource: 'job',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    this.emitStatus(updated, 'Job en pause');
    return updated;
  }

  async resume(actor: AuthenticatedUser, id: string, meta: RequestMetadata = {}) {
    const job = await this.getJobForActor(actor, id);

    if (job.status !== JobStatus.PAUSED) {
      throw new ConflictException('Seul un job en pause peut etre repris');
    }

    await this.control.resume(id);

    const heldByWorker = Boolean(job.startedAt) && !job.finishedAt;
    let updated: Job;

    if (heldByWorker) {
      updated = await this.prisma.job.update({
        where: { id },
        data: { status: JobStatus.RUNNING },
      });
    } else {
      await this.assertConcurrencyQuota(job.userId);
      updated = await this.prisma.job.update({
        where: { id },
        data: { status: JobStatus.QUEUED },
      });
      await this.enqueue(updated);
    }

    await this.prisma.jobLog.create({
      data: { jobId: id, level: LogLevel.INFO, message: 'Job repris par un utilisateur' },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'job.resume',
      resource: 'job',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    this.emitStatus(updated, 'Job repris');
    return updated;
  }

  async cancel(actor: AuthenticatedUser, id: string, meta: RequestMetadata = {}) {
    const job = await this.getJobForActor(actor, id);

    if (TERMINAL_STATUSES.includes(job.status)) {
      throw new ConflictException(`Le job est deja termine (${job.status})`);
    }

    await this.control.cancel(id);

    if (job.status === JobStatus.QUEUED) {
      await this.removeQueuedJob(job);
    }

    const updated = await this.prisma.job.update({
      where: { id },
      data: { status: JobStatus.CANCELLED, finishedAt: new Date() },
    });

    await this.prisma.jobLog.create({
      data: { jobId: id, level: LogLevel.WARN, message: 'Job annule par un utilisateur' },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'job.cancel',
      resource: 'job',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    this.emitStatus(updated, 'Job annule');
    await this.safeEmit(JOB_EVENTS.failed, { jobId: id, reason: 'CANCELLED' });
    return updated;
  }

  async retry(actor: AuthenticatedUser, id: string, meta: RequestMetadata = {}) {
    const job = await this.getJobForActor(actor, id);

    if (!RETRYABLE_STATUSES.includes(job.status)) {
      throw new ConflictException(
        'Seuls les jobs echoues ou annules peuvent etre relances. Creez un nouveau job.',
      );
    }

    await this.assertConcurrencyQuota(job.userId);
    await this.control.clear(id);

    const updated = await this.prisma.job.update({
      where: { id },
      data: {
        status: JobStatus.QUEUED,
        progress: 0,
        pagesScraped: 0,
        itemsScraped: 0,
        duplicatesSkipped: 0,
        errorMessage: null,
        startedAt: null,
        finishedAt: null,
        attempts: job.attempts >= job.maxAttempts ? job.attempts + 1 : job.attempts,
        bullJobId: null,
      },
    });

    await this.prisma.jobLog.create({
      data: {
        jobId: id,
        level: LogLevel.INFO,
        message: `Nouvelle tentative demandee (${updated.attempts + 1}/${updated.maxAttempts})`,
      },
    });

    await this.enqueue(updated);

    await this.audit.record({
      userId: actor.id,
      action: 'job.retry',
      resource: 'job',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    this.emitStatus(updated, 'Job relance');
    return updated;
  }

  // ─────────────────────────────────────────────────────────────
  // API interne utilisee par le worker de scraping
  // ─────────────────────────────────────────────────────────────

  async getExecutionContext(jobId: string): Promise<JobExecutionContext> {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { target: true, extractor: { include: { rules: { orderBy: { order: 'asc' } } } } },
    });
    if (!job) throw new NotFoundException('Job introuvable');
    return job;
  }

  async markRunning(jobId: string): Promise<Job> {
    const job = await this.prisma.job.update({
      where: { id: jobId },
      data: { status: JobStatus.RUNNING, startedAt: new Date(), errorMessage: null },
    });

    await this.prisma.jobLog.create({
      data: { jobId, level: LogLevel.INFO, message: 'Execution demarree' },
    });

    this.emitStatus(job, 'Execution demarree');
    return job;
  }

  async updateProgress(
    jobId: string,
    data: { pagesScraped: number; itemsScraped: number; duplicatesSkipped: number; progress: number },
  ): Promise<void> {
    const job = await this.prisma.job.update({
      where: { id: jobId },
      data: {
        pagesScraped: data.pagesScraped,
        itemsScraped: data.itemsScraped,
        duplicatesSkipped: data.duplicatesSkipped,
        progress: Math.min(99, Math.max(0, Math.round(data.progress))),
      },
      select: { id: true, userId: true, status: true, progress: true },
    });

    this.realtime.emitJobEvent(jobId, job.userId, REALTIME_EVENTS.jobProgress, {
      jobId,
      status: job.status,
      progress: job.progress,
      pagesScraped: data.pagesScraped,
      itemsScraped: data.itemsScraped,
      duplicatesSkipped: data.duplicatesSkipped,
      timestamp: new Date().toISOString(),
    });
  }

  async log(
    jobId: string,
    level: LogLevel,
    message: string,
    context?: Record<string, unknown>,
  ): Promise<void> {
    const entry = await this.prisma.jobLog.create({
      data: {
        jobId,
        level,
        message: message.slice(0, 2000),
        context: (context ?? undefined) as Prisma.InputJsonValue | undefined,
      },
      select: { id: true, level: true, message: true, context: true, createdAt: true },
    });

    const job = await this.prisma.job.findUnique({ where: { id: jobId }, select: { userId: true } });
    if (job) {
      this.realtime.emitJobEvent(jobId, job.userId, REALTIME_EVENTS.jobLog, {
        jobId,
        ...entry,
      });
    }
  }

  async complete(
    jobId: string,
    stats: { pagesScraped: number; itemsScraped: number; duplicatesSkipped: number },
  ): Promise<Job> {
    const job = await this.prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.COMPLETED,
        progress: 100,
        pagesScraped: stats.pagesScraped,
        itemsScraped: stats.itemsScraped,
        duplicatesSkipped: stats.duplicatesSkipped,
        finishedAt: new Date(),
        errorMessage: null,
      },
    });

    await this.prisma.jobLog.create({
      data: {
        jobId,
        level: LogLevel.INFO,
        message: `Execution terminee : ${stats.itemsScraped} resultats, ${stats.pagesScraped} pages`,
      },
    });

    await this.control.clear(jobId);
    this.emitStatus(job, 'Job termine');
    await this.safeEmit(JOB_EVENTS.completed, {
      jobId,
      scheduleId: job.scheduleId,
      userId: job.userId,
      itemsScraped: stats.itemsScraped,
    });

    return job;
  }

  async fail(jobId: string, reason: string): Promise<Job> {
    const job = await this.prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.FAILED,
        errorMessage: reason.slice(0, 2000),
        finishedAt: new Date(),
        attempts: { increment: 1 },
      },
    });

    await this.prisma.jobLog.create({
      data: { jobId, level: LogLevel.ERROR, message: `Execution echouee : ${reason.slice(0, 500)}` },
    });

    await this.control.clear(jobId);
    this.emitStatus(job, 'Job echoue');
    await this.safeEmit(JOB_EVENTS.failed, { jobId, scheduleId: job.scheduleId, reason });

    return job;
  }

  async controlState(jobId: string) {
    return this.control.getState(jobId);
  }

  // ─────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────

  private async getJobForActor(actor: AuthenticatedUser, id: string): Promise<Job> {
    const job = await this.prisma.job.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Job introuvable');
    assertOwnership(actor, job.userId, 'job');
    return job;
  }

  private async enqueue(job: Job): Promise<void> {
    const delay = job.scheduledFor ? Math.max(0, job.scheduledFor.getTime() - Date.now()) : 0;
    const queueJobId = `${job.id}_${job.attempts}_${Date.now()}`;

    const queued = await this.queue.add(
      SCRAPE_JOB_NAME,
      { jobId: job.id },
      {
        jobId: queueJobId,
        priority: PRIORITY_MAP[job.priority] ?? 3,
        delay,
        attempts: 1,
        removeOnComplete: { age: 3600, count: 500 },
        removeOnFail: { age: 86400, count: 500 },
      },
    );

    await this.prisma.job.update({
      where: { id: job.id },
      data: { bullJobId: queued.id ?? queueJobId },
    });
  }

  private async removeQueuedJob(job: Job): Promise<void> {
    if (!job.bullJobId) return;
    try {
      const queued = await this.queue.getJob(job.bullJobId);
      if (queued) {
        const state = await queued.getState();
        if (state === 'waiting' || state === 'delayed' || state === 'prioritized') {
          await queued.remove();
        }
      }
    } catch (error) {
      this.logger.warn(`Retrait du job ${job.id} de la file impossible : ${(error as Error).message}`);
    }
  }

  private async assertJobQuota(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { quotaMaxJobs: true },
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable');

    const active = await this.prisma.job.count({
      where: { userId, status: { in: ACTIVE_STATUSES } },
    });

    if (active >= user.quotaMaxJobs) {
      throw new ForbiddenException(
        `Quota atteint : ${user.quotaMaxJobs} jobs actifs maximum. Terminez ou annulez un job.`,
      );
    }
  }

  private async assertConcurrencyQuota(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { quotaMaxConcurrentJobs: true },
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable');

    const running = await this.prisma.job.count({
      where: { userId, status: JobStatus.RUNNING },
    });

    if (running >= user.quotaMaxConcurrentJobs) {
      throw new ForbiddenException(
        `Quota de concurrence atteint : ${user.quotaMaxConcurrentJobs} jobs simultanes maximum.`,
      );
    }
  }

  private emitStatus(job: Job, message: string): void {
    this.realtime.emitJobEvent(job.id, job.userId, REALTIME_EVENTS.jobStatus, {
      jobId: job.id,
      status: job.status,
      progress: job.progress,
      message,
      errorMessage: job.errorMessage,
      timestamp: new Date().toISOString(),
    });
  }

  private async safeEmit(event: string, payload: Record<string, unknown>): Promise<void> {
    try {
      await this.events.emitAsync(event, payload);
    } catch (error) {
      this.logger.error(`Echec du traitement de l evenement ${event} : ${(error as Error).message}`);
    }
  }
}
