import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { CryptoService } from './crypto/crypto.service';
import { MetricsService } from './metrics/metrics.service';
import { SafeHttpClient } from './net/safe-http.client';
import { UrlSafetyService } from './security/url-safety.service';

/** Services transverses disponibles dans toute l'application. */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [CryptoService, UrlSafetyService, SafeHttpClient, MetricsService],
  exports: [CryptoService, UrlSafetyService, SafeHttpClient, MetricsService],
})
export class CommonModule {}
