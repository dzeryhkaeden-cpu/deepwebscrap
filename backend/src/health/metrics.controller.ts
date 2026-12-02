import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { HealthService } from './health.service';

@ApiTags('System')
@Controller('metrics')
export class MetricsController {
  constructor(private readonly health: HealthService) {}

  @Public()
  @Get()
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/plain')
  @ApiOperation({ summary: 'Metriques Prometheus (processus, files, jobs, resultats)' })
  metrics(): Promise<string> {
    return this.health.metricsText();
  }
}
