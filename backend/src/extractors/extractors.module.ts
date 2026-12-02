import { Module } from '@nestjs/common';
import { FetchingModule } from '../scraper/fetching/fetching.module';
import { ExtractionModule } from '../scraper/extraction/extraction.module';
import { TargetsModule } from '../targets/targets.module';
import { ExtractorsController } from './extractors.controller';
import { ExtractorsService } from './extractors.service';

@Module({
  imports: [ExtractionModule, FetchingModule, TargetsModule],
  controllers: [ExtractorsController],
  providers: [ExtractorsService],
  exports: [ExtractorsService],
})
export class ExtractorsModule {}
