import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { TerminusModule } from '@nestjs/terminus';
import { SCRAPE_QUEUE } from '../jobs/queue.constants';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { MetricsController } from './metrics.controller';

@Module({
  imports: [TerminusModule, BullModule.registerQueue({ name: SCRAPE_QUEUE })],
  controllers: [HealthController, MetricsController],
  providers: [HealthService],
})
export class HealthModule {}
