import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { JobsModule } from '../jobs/jobs.module';
import { SCRAPE_QUEUE } from '../jobs/queue.constants';
import { ProxiesModule } from '../proxies/proxies.module';
import { ResultsModule } from '../results/results.module';
import { TargetsModule } from '../targets/targets.module';
import { FetchingModule } from './fetching/fetching.module';
import { ExtractionModule } from './extraction/extraction.module';
import { ScraperService } from './scraper.service';
import { ScraperWorkerService } from './scraper-worker.service';

@Module({
  imports: [
    BullModule.registerQueue({ name: SCRAPE_QUEUE }),
    JobsModule,
    FetchingModule,
    ExtractionModule,
    ProxiesModule,
    ResultsModule,
    TargetsModule,
  ],
  providers: [ScraperService, ScraperWorkerService],
  exports: [ScraperService],
})
export class ScraperModule {}
