import { Module } from '@nestjs/common';
import { RobotsService } from '../robots.service';
import { PageFetcherService } from './page-fetcher.service';
import { PlaywrightService } from './playwright.service';

/** Recuperation de pages (statique + JavaScript) reutilisable hors du worker. */
@Module({
  providers: [PlaywrightService, PageFetcherService, RobotsService],
  exports: [PlaywrightService, PageFetcherService, RobotsService],
})
export class FetchingModule {}
