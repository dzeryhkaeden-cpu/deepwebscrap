import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CommonModule } from './common/common.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { MetricsInterceptor } from './common/interceptors/metrics.interceptor';
import { RedisModule } from './common/redis/redis.module';
import { RedisService } from './common/redis/redis.service';
import configuration from './config/configuration';
import { validateEnvironment } from './config/env.validation';
import { ExportsModule } from './exports/exports.module';
import { ExtractorsModule } from './extractors/extractors.module';
import { GatewayModule } from './gateway/gateway.module';
import { HealthModule } from './health/health.module';
import { JobsModule } from './jobs/jobs.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProxiesModule } from './proxies/proxies.module';
import { ResultsModule } from './results/results.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { ScraperModule } from './scraper/scraper.module';
import { TargetsModule } from './targets/targets.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      validate: validateEnvironment,
    }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get<string>('logLevel') ?? 'info',
          genReqId: (request: IncomingMessage, response: ServerResponse) => {
            const existing = (request as IncomingMessage & { id?: string | number }).id;
            const id =
              typeof existing === 'string'
                ? existing
                : existing !== undefined
                  ? String(existing)
                  : randomUUID();
            response.setHeader('x-request-id', id);
            return id;
          },
          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.headers["x-api-key"]',
              'res.headers["set-cookie"]',
            ],
            remove: true,
          },
          autoLogging: {
            ignore: (request: IncomingMessage) =>
              Boolean(request.url && /\/health|\/metrics/.test(request.url)),
          },
          transport: config.get<boolean>('isProduction')
            ? undefined
            : {
                target: 'pino-pretty',
                options: { singleLine: true, colorize: true, translateTime: 'SYS:HH:MM:ss' },
              },
        },
      }),
    }),
    EventEmitterModule.forRoot({ maxListeners: 25 }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          name: 'default',
          ttl: (config.get<number>('security.throttleTtlSeconds') ?? 60) * 1000,
          limit: config.get<number>('security.throttleLimit') ?? 120,
        },
      ],
    }),
    BullModule.forRootAsync({
      inject: [RedisService],
      useFactory: (redis: RedisService) => ({ connection: redis.bullConnection }),
    }),
    BullModule.registerQueue({ name: 'scrape' }),

    PrismaModule,
    RedisModule,
    CommonModule,
    GatewayModule,
    AuditModule,
    AuthModule,
    UsersModule,
    TargetsModule,
    ExtractorsModule,
    ProxiesModule,
    JobsModule,
    ResultsModule,
    ExportsModule,
    ScraperModule,
    SchedulerModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: MetricsInterceptor },
  ],
})
export class AppModule {}
