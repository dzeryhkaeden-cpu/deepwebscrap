import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService, HealthIndicatorResult } from '@nestjs/terminus';
import { Public } from '../common/decorators/public.decorator';
import { HealthService } from './health.service';

@ApiTags('System')
@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly indicators: HealthService,
  ) {}

  @Public()
  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Etat complet : API, PostgreSQL, Redis, workers' })
  check() {
    return this.health.check([
      (): Promise<HealthIndicatorResult> => this.indicators.checkDatabase(),
      (): Promise<HealthIndicatorResult> => this.indicators.checkRedis(),
      (): Promise<HealthIndicatorResult> => this.indicators.checkQueue(),
    ]);
  }

  @Public()
  @Get('live')
  @ApiOperation({ summary: 'Sonde de liveness (processus vivant)' })
  live() {
    return this.indicators.liveness();
  }

  @Public()
  @Get('ready')
  @ApiOperation({ summary: 'Sonde de readiness (dependances pretes)' })
  async ready() {
    const [database, redis] = await Promise.all([
      this.indicators.checkDatabase(),
      this.indicators.checkRedis(),
    ]);

    const ready = database.database.status === 'up' && redis.redis.status === 'up';
    return {
      status: ready ? 'ready' : 'not_ready',
      checks: { ...database, ...redis },
      timestamp: new Date().toISOString(),
    };
  }

  @Public()
  @Get('summary')
  @ApiOperation({ summary: 'Resume systeme detaille (metriques applicatives)' })
  summary() {
    return this.indicators.summary();
  }
}
