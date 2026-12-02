import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { TokenService } from '../auth/token.service';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from './realtime.service';

const corsOrigins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * Gateway Socket.IO (namespace /ws).
 * Authentification par jeton d'acces dans le handshake, puis abonnement
 * aux rooms "user:<id>" et "job:<id>" (proprietaire uniquement).
 */
@WebSocketGateway({
  namespace: '/ws',
  cors: { origin: corsOrigins, credentials: true },
  transports: ['websocket', 'polling'],
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly realtime: RealtimeService,
    private readonly tokens: TokenService,
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Server): void {
    this.realtime.setServer(server);
    this.logger.log('Gateway Socket.IO initialisee sur /ws');
  }

  async handleConnection(client: Socket): Promise<void> {
    const rawToken =
      (client.handshake.auth?.token as string | undefined) ??
      (client.handshake.headers.authorization?.startsWith('Bearer ')
        ? client.handshake.headers.authorization.slice(7)
        : undefined);

    if (!rawToken) {
      client.emit('unauthorized', { message: 'Jeton requis' });
      client.disconnect(true);
      return;
    }

    try {
      const payload = this.tokens.verifyAccessToken(rawToken);
      const user = await this.auth.validateAccessPayload(payload);

      client.data.user = user;
      await client.join(`user:${user.id}`);
      client.emit('connected', {
        userId: user.id,
        role: user.role,
        timestamp: new Date().toISOString(),
      });
    } catch {
      client.emit('unauthorized', { message: 'Jeton invalide ou expire' });
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket): void {
    const user = client.data?.user as AuthenticatedUser | undefined;
    this.logger.debug(`Client deconnecte (${user?.id ?? 'anonyme'})`);
  }

  @SubscribeMessage('job:subscribe')
  async subscribeToJob(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { jobId?: string },
  ): Promise<{ ok: boolean; error?: string }> {
    const user = client.data?.user as AuthenticatedUser | undefined;
    if (!user) return { ok: false, error: 'Non authentifie' };

    const jobId = body?.jobId;
    if (!jobId || typeof jobId !== 'string') {
      return { ok: false, error: 'jobId requis' };
    }

    const job = await this.prisma.job.findFirst({
      where: {
        id: jobId,
        ...(user.role === 'ADMIN' ? {} : { userId: user.id }),
      },
      select: { id: true },
    });

    if (!job) return { ok: false, error: 'Job introuvable' };

    await client.join(`job:${jobId}`);
    return { ok: true };
  }

  @SubscribeMessage('job:unsubscribe')
  async unsubscribeFromJob(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { jobId?: string },
  ): Promise<{ ok: boolean }> {
    if (body?.jobId) {
      await client.leave(`job:${body.jobId}`);
    }
    return { ok: true };
  }

  @SubscribeMessage('ping')
  ping(): { pong: string } {
    return { pong: new Date().toISOString() };
  }
}
