import { Injectable, Logger } from '@nestjs/common';
import type { Server } from 'socket.io';

export const REALTIME_EVENTS = {
  jobStatus: 'job.status',
  jobProgress: 'job.progress',
  jobLog: 'job.log',
  notification: 'notification',
  systemAlert: 'system.alert',
} as const;

/**
 * Passerelle d'emission Socket.IO.
 * Les modules metier emettent via ce service, sans dependre du gateway.
 */
@Injectable()
export class RealtimeService {
  private readonly logger = new Logger(RealtimeService.name);
  private server: Server | null = null;

  setServer(server: Server): void {
    this.server = server;
  }

  isReady(): boolean {
    return this.server !== null;
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  emitToJob(jobId: string, event: string, payload: unknown): void {
    this.server?.to(`job:${jobId}`).emit(event, payload);
  }

  /** Emission sur les canaux utilisateur et job (progression, logs, statuts). */
  emitJobEvent(jobId: string, userId: string, event: string, payload: unknown): void {
    this.emitToJob(jobId, event, payload);
    this.emitToUser(userId, event, payload);
  }

  emitSystemAlert(level: 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL', message: string, data?: unknown): void {
    this.server?.emit(REALTIME_EVENTS.systemAlert, {
      level,
      message,
      data: data ?? null,
      timestamp: new Date().toISOString(),
    });
  }

  connectedClients(): number {
    const engine = this.server?.engine as { clientsCount?: number } | undefined;
    return engine?.clientsCount ?? 0;
  }

  logEmission(event: string, target: string): void {
    this.logger.debug(`Evenement ${event} -> ${target}`);
  }
}
