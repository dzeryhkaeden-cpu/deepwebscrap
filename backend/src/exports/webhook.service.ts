import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID } from 'node:crypto';
import { SafeHttpClient } from '../common/net/safe-http.client';
import { UrlSafetyService } from '../common/security/url-safety.service';

export interface WebhookResult {
  delivered: boolean;
  attempts: number;
  status: number | null;
  error?: string;
  deliveryId: string;
}

/**
 * Webhooks sortants signes (HMAC-SHA256).
 * - URL validee contre les acces internes (SSRF)
 * - signature `sha256=<hmac(timestamp.body, secret)>` + identifiant de livraison
 * - redirections refusees, tentatives limitees avec backoff
 */
@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly http: SafeHttpClient,
    private readonly urlSafety: UrlSafetyService,
    private readonly config: ConfigService,
  ) {}

  async dispatch(
    url: string,
    event: string,
    payload: unknown,
    secret?: string | null,
  ): Promise<WebhookResult> {
    const deliveryId = randomUUID();
    const maxAttempts = Math.max(1, this.config.get<number>('webhook.maxAttempts') ?? 3);
    const timeoutMs = this.config.get<number>('webhook.timeoutMs') ?? 10000;

    let lastError: string | undefined;
    let lastStatus: number | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.urlSafety.assertSafeUrl(url);

        const body = JSON.stringify({
          id: deliveryId,
          event,
          timestamp: new Date().toISOString(),
          data: payload,
        });
        const timestamp = Math.floor(Date.now() / 1000).toString();

        const headers: Record<string, string> = {
          'content-type': 'application/json',
          'user-agent': 'DeepWebScraper-Webhook/1.0',
          'x-dws-event': event,
          'x-dws-delivery': deliveryId,
          'x-dws-timestamp': timestamp,
        };

        if (secret) {
          headers['x-dws-signature'] = `sha256=${createHmac('sha256', secret)
            .update(`${timestamp}.${body}`)
            .digest('hex')}`;
        }

        const response = await this.http.request(url, {
          method: 'POST',
          headers,
          body,
          timeoutMs,
          maxRedirects: 0,
        });

        lastStatus = response.status;
        if (response.status >= 200 && response.status < 300) {
          return { delivered: true, attempts: attempt, status: response.status, deliveryId };
        }

        lastError = `Statut HTTP ${response.status}`;
      } catch (error) {
        lastError = (error as Error).message;
      }

      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** (attempt - 1)));
      }
    }

    this.logger.warn(`Webhook ${event} non delivre (${lastError ?? 'inconnu'})`);
    return {
      delivered: false,
      attempts: maxAttempts,
      status: lastStatus,
      error: lastError,
      deliveryId,
    };
  }
}
