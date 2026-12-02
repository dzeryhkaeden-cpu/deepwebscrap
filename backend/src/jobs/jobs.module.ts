import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { JobControlService } from './job-control.service';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';
import { SCRAPE_QUEUE } from './queue.constants';

@Module({
  imports: [BullModule.registerQueue({ name: SCRAPE_QUEUE })],
  controllers: [JobsController],
  providers: [JobsService, JobControlService],
  exports: [JobsService, JobControlService, BullModule],
})
export class JobsModule {}
