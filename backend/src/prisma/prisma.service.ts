import { INestApplication, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'warn' },
        { emit: 'event', level: 'error' },
      ],
      errorFormat: 'minimal',
    });
  }

  async onModuleInit(): Promise<void> {
    // Logs Prisma structures (aucune donnee metier sensible n'est journalisee)
    (this as unknown as { $on: (event: string, cb: (e: unknown) => void) => void }).$on(
      'warn',
      (event) => this.logger.warn(`Prisma: ${JSON.stringify(event)}`),
    );
    (this as unknown as { $on: (event: string, cb: (e: unknown) => void) => void }).$on(
      'error',
      (event) => this.logger.error(`Prisma: ${JSON.stringify(event)}`),
    );

    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async enableShutdownHooks(app: INestApplication): Promise<void> {
    process.on('beforeExit', () => {
      void app.close();
    });
  }

  /** Verification de disponibilite (health check). */
  async ping(): Promise<boolean> {
    await this.$queryRaw`SELECT 1`;
    return true;
  }
}
