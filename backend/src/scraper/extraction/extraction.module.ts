import { Module } from '@nestjs/common';
import { ExtractorEngine } from './extractor-engine';

/** Moteur d'extraction reutilisable (scraper + tests d'extracteurs). */
@Module({
  providers: [ExtractorEngine],
  exports: [ExtractorEngine],
})
export class ExtractionModule {}
