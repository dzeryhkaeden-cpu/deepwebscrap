import {
  BadGatewayException,
  Injectable,
  Logger,
  RequestTimeoutException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UrlSafetyService } from '../security/url-safety.service';

export interface SafeRequestOptions {
  method?: 'GET' | 'HEAD' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
  allowedDomains?: string[];
  allowPrivateNetworks?: boolean;
  signal?: AbortSignal;
}

export interface SafeResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
  finalUrl: string;
  redirects: number;
  latencyMs: number;
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;
const SENSITIVE_HEADERS = new Set(['authorization', 'cookie', 'proxy-authorization']);

/**
 * Client HTTP sortant securise.
 * - chaque hop (y compris les redirections) est valide contre les attaques SSRF
 * - taille de reponse et duree bornees
 * - les en-tetes sensibles ne sont pas propages vers un autre hote
 */
@Injectable()
export class SafeHttpClient {
  private readonly logger = new Logger(SafeHttpClient.name);

  constructor(
    private readonly urlSafety: UrlSafetyService,
    private readonly config: ConfigService,
  ) {}

  async request(rawUrl: string, options: SafeRequestOptions = {}): Promise<SafeResponse> {
    const startedAt = Date.now();
    const maxRedirects = options.maxRedirects ?? 5;
    const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
    const timeoutMs = options.timeoutMs ?? this.config.get<number>('scraper.timeoutMs') ?? 30000;

    let current = await this.urlSafety.assertSafeUrl(rawUrl, {
      allowedDomains: options.allowedDomains,
      allowPrivateNetworks: options.allowPrivateNetworks,
    });
    const originHost = current.hostname.toLowerCase();

    let headers: Record<string, string> = {
      'user-agent': this.config.get<string>('scraper.userAgent') ?? 'DeepWebScraperBot/1.0',
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': 'fr-FR,fr;q=0.9,en;q=0.8',
      ...this.sanitizeHeaders(options.headers ?? {}),
    };

    let method = options.method ?? 'GET';
    let body = options.body;

    for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const externalAbort = () => controller.abort();
      options.signal?.addEventListener('abort', externalAbort, { once: true });

      try {
        const response = await fetch(current, {
          method,
          headers,
          body,
          redirect: 'manual',
          signal: controller.signal,
        });

        if (REDIRECT_STATUSES.has(response.status)) {
          const location = response.headers.get('location');
          if (!location) {
            throw new BadGatewayException('Redirection sans en-tete Location');
          }

          const next = new URL(location, current);
          const validated = await this.urlSafety.assertSafeUrl(next.toString(), {
            allowedDomains: options.allowedDomains,
            allowPrivateNetworks: options.allowPrivateNetworks,
          });

          // Ne jamais propager les identifiants vers un autre hote
          if (validated.hostname.toLowerCase() !== originHost) {
            headers = Object.fromEntries(
              Object.entries(headers).filter(([key]) => !SENSITIVE_HEADERS.has(key.toLowerCase())),
            );
          }

          if (response.status === 303) {
            method = 'GET';
            body = undefined;
          }

          current = validated;
          continue;
        }

        const text = await this.readBody(response, maxBytes);

        const responseHeaders: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });

        return {
          status: response.status,
          headers: responseHeaders,
          body: text,
          finalUrl: current.toString(),
          redirects,
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        if (error instanceof BadGatewayException) throw error;

        if ((error as Error)?.name === 'AbortError') {
          if (options.signal?.aborted) {
            throw new RequestTimeoutException('Requete annulee');
          }
          throw new RequestTimeoutException(`Delai depasse pour ${current.hostname} (${timeoutMs} ms)`);
        }

        throw new BadGatewayException(
          `Echec reseau vers ${current.hostname} : ${(error as Error).message}`,
        );
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener('abort', externalAbort);
      }
    }

    this.logger.warn(`Trop de redirections pour ${rawUrl}`);
    throw new BadGatewayException('Trop de redirections');
  }

  private async readBody(response: Response, maxBytes: number): Promise<string> {
    if (!response.body) return '';

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;

        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new BadGatewayException(
            `Reponse trop volumineuse (> ${Math.floor(maxBytes / 1024)} Ko)`,
          );
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString('utf8');
  }

  private sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (typeof value !== 'string') continue;
      if (value.includes('\n') || value.includes('\r')) continue; // anti header injection
      clean[key.toLowerCase()] = value;
    }
    return clean;
  }
}
