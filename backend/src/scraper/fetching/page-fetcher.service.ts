import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Target } from '@prisma/client';
import { SafeHttpClient } from '../../common/net/safe-http.client';
import type { ProxyConnection } from '../../common/types/proxy';
import { RobotsService } from '../robots.service';
import { SiteAnalyzer, SiteAnalysis } from '../site-analyzer';
import type { ExtractorConfig } from '../extraction/extraction.types';
import {
  LoginConfiguration,
  PlaywrightService,
} from './playwright.service';

export interface FetchedPage {
  html: string;
  finalUrl: string;
  status: number;
  rendered: boolean;
  contentType: string | null;
  analysis: SiteAnalysis | null;
}

export interface FetchRequest {
  url: string;
  target: Target;
  access: {
    headers: Record<string, string>;
    cookies: Record<string, string>;
    authConfig: Record<string, unknown> | null;
  };
  config?: ExtractorConfig;
  forceDynamic?: boolean;
  proxy?: ProxyConnection | null;
  signal?: AbortSignal;
}

const HTML_CONTENT_TYPES = ['text/html', 'application/xhtml+xml', 'application/xml', 'text/plain'];

/**
 * Recuperation d'une page : Cheerio/HTTP pour le statique, Playwright pour le JavaScript.
 * La detection de site dynamique peut declencher un rendu Playwright automatique.
 */
@Injectable()
export class PageFetcherService {
  private readonly logger = new Logger(PageFetcherService.name);

  constructor(
    private readonly http: SafeHttpClient,
    private readonly playwright: PlaywrightService,
    private readonly robots: RobotsService,
    private readonly config: ConfigService,
  ) {}

  async fetch(request: FetchRequest): Promise<FetchedPage> {
    const { target } = request;

    if (target.respectRobotsTxt) {
      const allowed = await this.robots.isAllowed(request.url, target.allowedDomains);
      if (!allowed) {
        throw new ForbiddenException(
          `robots.txt interdit l acces a ${request.url} pour ce robot`,
        );
      }
    }

    const wantsDynamic =
      request.forceDynamic === true ||
      request.config?.dynamic === true ||
      target.type === 'DYNAMIC' ||
      target.type === 'FORM' ||
      target.type === 'AUTHORIZED_PRIVATE';

    if (wantsDynamic) {
      return this.renderDynamic(request);
    }

    const staticPage = await this.fetchStatic(request);
    const analysis = SiteAnalyzer.analyze(staticPage.html);

    if (analysis.dynamic) {
      this.logger.log(
        `Page ${request.url} detectee dynamique (${analysis.reasons.join(', ')}), rendu Playwright`,
      );
      try {
        const rendered = await this.renderDynamic(request, analysis);
        return rendered;
      } catch (error) {
        this.logger.warn(
          `Rendu Playwright impossible pour ${request.url}, repli statique : ${(error as Error).message}`,
        );
      }
    }

    return { ...staticPage, analysis };
  }

  private async fetchStatic(request: FetchRequest): Promise<FetchedPage> {
    const { target } = request;
    const timeoutMs = this.config.get<number>('scraper.timeoutMs') ?? 30000;

    const headers: Record<string, string> = { ...request.access.headers };
    const cookieHeader = this.buildCookieHeader(request.access.cookies);
    if (cookieHeader) headers.cookie = cookieHeader;

    const response = await this.http.request(request.url, {
      headers,
      timeoutMs,
      allowedDomains: target.allowedDomains,
      maxBytes: 10 * 1024 * 1024,
      signal: request.signal,
    });

    if (response.status >= 400) {
      throw new BadGatewayException(
        `La page ${request.url} a repondu avec le statut HTTP ${response.status}`,
      );
    }

    const contentType = response.headers['content-type'] ?? null;
    if (contentType && !HTML_CONTENT_TYPES.some((type) => contentType.includes(type))) {
      throw new BadGatewayException(
        `Type de contenu non supporte (${contentType}) pour ${request.url}`,
      );
    }

    return {
      html: response.body,
      finalUrl: response.finalUrl,
      status: response.status,
      rendered: false,
      contentType,
      analysis: null,
    };
  }

  private async renderDynamic(
    request: FetchRequest,
    analysis?: SiteAnalysis,
  ): Promise<FetchedPage> {
    const timeoutMs = this.config.get<number>('scraper.timeoutMs') ?? 30000;

    const rendered = await this.playwright.render({
      url: request.url,
      allowedDomains: request.target.allowedDomains,
      headers: request.access.headers,
      cookies: request.access.cookies,
      auth: (request.access.authConfig ?? null) as LoginConfiguration | null,
      waitFor: request.config?.waitFor,
      proxy: request.proxy ?? null,
      timeoutMs,
      signal: request.signal,
    });

    if (rendered.status >= 400) {
      throw new BadGatewayException(
        `La page ${request.url} a repondu avec le statut HTTP ${rendered.status}`,
      );
    }

    return {
      html: rendered.html,
      finalUrl: rendered.finalUrl,
      status: rendered.status,
      rendered: true,
      contentType: 'text/html',
      analysis: analysis ?? SiteAnalyzer.analyze(rendered.html),
    };
  }

  private buildCookieHeader(cookies: Record<string, string>): string | null {
    const entries = Object.entries(cookies ?? {});
    if (entries.length === 0) return null;

    return entries
      .filter(([name, value]) => /^[^\s=;,]+$/.test(name) && !/[\r\n;]/.test(value))
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
  }
}
