import { Module } from '@nestjs/common';
import { ExportsService } from './exports.service';
import { WebhookService } from './webhook.service';

@Module({
  providers: [ExportsService, WebhookService],
  exports: [ExportsService, WebhookService],
})
export class ExportsModule {}
