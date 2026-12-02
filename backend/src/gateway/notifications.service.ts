import { Injectable } from '@nestjs/common';
import {
  NotificationLevel,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { REALTIME_EVENTS, RealtimeService } from './realtime.service';

export interface CreateNotificationInput {
  userId: string;
  type?: NotificationType;
  level?: NotificationLevel;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}

/** Notifications persistantes + diffusion temps reel. */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async create(input: CreateNotificationInput) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type ?? NotificationType.SYSTEM,
        level: input.level ?? NotificationLevel.INFO,
        title: input.title,
        message: input.message,
        data: (input.data ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });

    this.realtime.emitToUser(input.userId, REALTIME_EVENTS.notification, notification);
    return notification;
  }

  async list(
    userId: string,
    page: number,
    limit: number,
    unreadOnly = false,
  ): Promise<PaginatedResult<unknown>> {
    const where: Prisma.NotificationWhereInput = { userId };
    if (unreadOnly) where.readAt = null;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return paginated(data, total, page, limit);
  }

  async markRead(userId: string, id: string): Promise<{ read: true }> {
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { read: true };
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: result.count };
  }
}
