import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Prisma, Role, Schedule } from '@prisma/client';
import { parseExpression } from 'cron-parser';
import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import type { AuthenticatedUser, RequestMetadata } from '../common/types/authenticated-user';
import { assertOwnership } from '../common/utils/access.util';
import { NotificationsService } from '../gateway/notifications.service';
import { JobCompletedEvent, JobFailedEvent, JOB_EVENTS } from '../jobs/jobs.events';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { WebhookService } from '../exports/webhook.service';
import { ResultsService } from '../results/results.service';
import { TargetsService } from '../targets/targets.service';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { QuerySchedulesDto } from './dto/query-schedules.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';

/**
 * Planification cron des collectes et detection des changements
 * entre deux executions consecutives d'une meme planification.
 */
@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobsService,
    private readonly results: ResultsService,
    private readonly targets: TargetsService,
    private readonly notifications: NotificationsService,
    private readonly webhooks: WebhookService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async create(
    actor: AuthenticatedUser,
    dto: CreateScheduleDto,
    meta: RequestMetadata = {},
  ): Promise<Schedule> {
    await this.assertTargetAndExtractor(actor, dto.targetId, dto.extractorId);

    const timezone = this.validateTimezone(dto.timezone ?? 'UTC');
    const nextRunAt = this.computeNextRun(dto.cron, timezone);

    const schedule = await this.prisma.schedule.create({
      data: {
        userId: actor.id,
        targetId: dto.targetId,
        extractorId: dto.extractorId,
        name: dto.name,
        cron: dto.cron.trim(),
        timezone,
        isActive: dto.isActive ?? true,
        compareChanges: dto.compareChanges ?? true,
        notifyOnChange: dto.notifyOnChange ?? true,
        webhookUrl: dto.webhookUrl ?? null,
        webhookSecretEnc: dto.webhookSecret ? this.crypto.encrypt(dto.webhookSecret) : null,
        nextRunAt: (dto.isActive ?? true) ? nextRunAt : null,
      },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'schedule.create',
      resource: 'schedule',
      resourceId: schedule.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { cron: schedule.cron, timezone: schedule.timezone },
    });

    return schedule;
  }

  async list(
    actor: AuthenticatedUser,
    query: QuerySchedulesDto,
  ): Promise<PaginatedResult<Schedule>> {
    const where: Prisma.ScheduleWhereInput = {};
    if (actor.role !== 'ADMIN') where.userId = actor.id;
    if (query.targetId) where.targetId = query.targetId;
    if (typeof query.isActive === 'boolean') where.isActive = query.isActive;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.schedule.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.schedule.count({ where }),
    ]);

    return paginated(data, total, query.page, query.limit);
  }

  async findOne(actor: AuthenticatedUser, id: string): Promise<Schedule> {
    const schedule = await this.prisma.schedule.findUnique({ where: { id } });
    if (!schedule) throw new NotFoundException('Planification introuvable');
    assertOwnership(actor, schedule.userId, 'planification');
    return schedule;
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateScheduleDto,
    meta: RequestMetadata = {},
  ): Promise<Schedule> {
    const existing = await this.findOne(actor, id);

    const targetId = dto.targetId ?? existing.targetId;
    const extractorId = dto.extractorId ?? existing.extractorId;
    if (dto.targetId || dto.extractorId) {
      await this.assertTargetAndExtractor(actor, targetId, extractorId);
    }

    const cron = dto.cron?.trim() ?? existing.cron;
    const timezone = this.validateTimezone(dto.timezone ?? existing.timezone);
    const isActive = dto.isActive ?? existing.isActive;

    const data: Prisma.ScheduleUpdateInput = {
      targetId,
      extractorId,
      cron,
      timezone,
      isActive,
      nextRunAt: isActive ? this.computeNextRun(cron, timezone) : null,
    };

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.compareChanges !== undefined) data.compareChanges = dto.compareChanges;
    if (dto.notifyOnChange !== undefined) data.notifyOnChange = dto.notifyOnChange;
    if (dto.webhookUrl !== undefined) data.webhookUrl = dto.webhookUrl ?? null;
    if (dto.webhookSecret !== undefined) {
      data.webhookSecretEnc = dto.webhookSecret ? this.crypto.encrypt(dto.webhookSecret) : null;
    }

    const updated = await this.prisma.schedule.update({ where: { id }, data });

    await this.audit.record({
      userId: actor.id,
      action: 'schedule.update',
      resource: 'schedule',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { cron, timezone, isActive },
    });

    return updated;
  }

  async remove(
    actor: AuthenticatedUser,
    id: string,
    meta: RequestMetadata = {},
  ): Promise<{ deleted: true }> {
    await this.findOne(actor, id);
    await this.prisma.schedule.delete({ where: { id } });

    await this.audit.record({
      userId: actor.id,
      action: 'schedule.delete',
      resource: 'schedule',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return { deleted: true };
  }

  /** Declaration manuelle d'une execution (sans attendre le cron). */
  async trigger(actor: AuthenticatedUser, id: string): Promise<{ jobId: string }> {
    const schedule = await this.findOne(actor, id);
    const job = await this.dispatch(schedule);
    if (!job) throw new ConflictException('Execution impossible (quota ou configuration)');
    return { jobId: job.id };
  }

  /** Boucle de planification : cree un job pour chaque planification due. */
  @Cron(CronExpression.EVERY_MINUTE)
  async tick(): Promise<void> {
    if ((this.config.get<string>('processMode') ?? 'all') === 'worker') return;

    const due = await this.prisma.schedule.findMany({
      where: { isActive: true, nextRunAt: { lte: new Date() } },
      orderBy: { nextRunAt: 'asc' },
      take: 25,
    });

    for (const schedule of due) {
      try {
        await this.dispatch(schedule);
      } catch (error) {
        this.logger.error(
          `Planification ${schedule.id} en echec : ${(error as Error).message}`,
        );
      }
    }
  }

  /** Detection des changements apres chaque collecte planifiee. */
  @OnEvent(JOB_EVENTS.completed, { async: true })
  async onJobCompleted(event: JobCompletedEvent): Promise<void> {
    if (!event.scheduleId) return;

    const schedule = await this.prisma.schedule.findUnique({ where: { id: event.scheduleId } });
    if (!schedule || !schedule.compareChanges) return;

    const previous = await this.prisma.job.findFirst({
      where: {
        scheduleId: schedule.id,
        status: 'COMPLETED',
        id: { not: event.jobId },
      },
      orderBy: { finishedAt: 'desc' },
      select: { id: true },
    });

    if (!previous) return;

    const actor = this.systemActor(schedule.userId);
    const comparison = await this.results.compare(actor, previous.id, event.jobId);
    const totalChanges = comparison.added + comparison.removed + comparison.changed;

    if (totalChanges === 0) {
      this.logger.debug(`Aucun changement pour la planification ${schedule.id}`);
      return;
    }

    const summary = `${comparison.added} ajout(s), ${comparison.removed} suppression(s), ${comparison.changed} modification(s)`;

    await this.audit.record({
      userId: schedule.userId,
      action: 'schedule.change_detected',
      resource: 'schedule',
      resourceId: schedule.id,
      metadata: {
        jobId: event.jobId,
        previousJobId: previous.id,
        added: comparison.added,
        removed: comparison.removed,
        changed: comparison.changed,
      },
    });

    if (schedule.notifyOnChange) {
      await this.notifications.create({
        userId: schedule.userId,
        type: 'SCHEDULE_CHANGE',
        level: 'WARNING',
        title: `Changements detectes : ${schedule.name}`,
        message: summary,
        data: {
          scheduleId: schedule.id,
          jobId: event.jobId,
          previousJobId: previous.id,
          added: comparison.added,
          removed: comparison.removed,
          changed: comparison.changed,
        },
      });
    }

    if (schedule.webhookUrl) {
      const secret = schedule.webhookSecretEnc
        ? this.crypto.decrypt(schedule.webhookSecretEnc)
        : null;

      await this.webhooks.dispatch(
        schedule.webhookUrl,
        'schedule.change',
        {
          scheduleId: schedule.id,
          scheduleName: schedule.name,
          jobId: event.jobId,
          previousJobId: previous.id,
          added: comparison.added,
          removed: comparison.removed,
          changed: comparison.changed,
          sampleUrls: {
            added: comparison.samples.added.slice(0, 20).map((row) => row.url),
            removed: comparison.samples.removed.slice(0, 20).map((row) => row.url),
            changed: comparison.samples.changed.slice(0, 20).map((row) => row.url),
          },
        },
        secret,
      );
    }
  }

  @OnEvent(JOB_EVENTS.failed, { async: true })
  async onJobFailed(event: JobFailedEvent): Promise<void> {
    if (!event.scheduleId) return;

    const schedule = await this.prisma.schedule.findUnique({
      where: { id: event.scheduleId },
      select: { id: true, name: true, userId: true },
    });
    if (!schedule) return;

    await this.notifications.create({
      userId: schedule.userId,
      type: 'JOB_STATUS',
      level: 'ERROR',
      title: `Collecte planifiee en echec : ${schedule.name}`,
      message: event.reason.slice(0, 500),
      data: { scheduleId: schedule.id, jobId: event.jobId },
    });
  }

  private async dispatch(schedule: Schedule) {
    const nextRunAt = this.computeNextRun(schedule.cron, schedule.timezone);

    // Avance la planification avant execution pour eviter les doublons
    await this.prisma.schedule.update({
      where: { id: schedule.id },
      data: { lastRunAt: new Date(), nextRunAt },
    });

    try {
      const job = await this.jobs.create(
        this.systemActor(schedule.userId),
        {
          targetId: schedule.targetId,
          extractorId: schedule.extractorId,
          name: `${schedule.name} (planifie)`,
        },
        {},
        { scheduleId: schedule.id },
      );

      await this.audit.record({
        userId: schedule.userId,
        action: 'schedule.run',
        resource: 'schedule',
        resourceId: schedule.id,
        metadata: { jobId: job.id, nextRunAt: nextRunAt.toISOString() },
      });

      return job;
    } catch (error) {
      this.logger.warn(
        `Execution de la planification ${schedule.id} impossible : ${(error as Error).message}`,
      );

      await this.notifications.create({
        userId: schedule.userId,
        type: 'SYSTEM',
        level: 'ERROR',
        title: `Planification non executee : ${schedule.name}`,
        message: (error as Error).message.slice(0, 500),
        data: { scheduleId: schedule.id },
      });

      return null;
    }
  }

  private async assertTargetAndExtractor(
    actor: AuthenticatedUser,
    targetId: string,
    extractorId: string,
  ): Promise<void> {
    await this.targets.getEntity(actor, targetId);

    const extractor = await this.prisma.extractor.findFirst({
      where: { id: extractorId, deletedAt: null },
      select: { id: true, userId: true, targetId: true, isActive: true },
    });

    if (!extractor) throw new NotFoundException('Extracteur introuvable');
    assertOwnership(actor, extractor.userId, 'extracteur');
    if (!extractor.isActive) throw new ConflictException('L extracteur est desactive');
    if (extractor.targetId && extractor.targetId !== targetId) {
      throw new ConflictException('L extracteur n est pas associe a cette cible');
    }
  }

  private computeNextRun(cron: string, timezone: string, from: Date = new Date()): Date {
    try {
      const interval = parseExpression(cron, { tz: timezone, currentDate: from });
      return interval.next().toDate();
    } catch (error) {
      throw new BadRequestException(
        `Expression cron invalide : ${(error as Error).message}`,
      );
    }
  }

  private validateTimezone(timezone: string): string {
    try {
      new Intl.DateTimeFormat('fr-FR', { timeZone: timezone });
      return timezone;
    } catch {
      throw new BadRequestException(`Fuseau horaire invalide : ${timezone}`);
    }
  }

  private systemActor(userId: string): AuthenticatedUser {
    return { id: userId, email: '', role: Role.ANALYST };
  }
}
