import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import robotsParser from 'robots-parser';
import { SafeHttpClient } from '../common/net/safe-http.client';

type RobotsFile = ReturnType<typeof robotsParser>;

interface CacheEntry {
  robots: RobotsFile | null;
  fetchedAt: number;
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;

/**
 * Respect de robots.txt avec cache memoire par origine.
 * En cas d'indisponibilite du fichier, l'acces est autorise par defaut.
 */
@Injectable()
export class RobotsService {
  private readonly logger = new Logger(RobotsService.name);
  private readonly cache = new Map<string, CacheEntry>();

  constructor(
    private readonly http: SafeHttpClient,
    private readonly config: ConfigService,
  ) {}

  async isAllowed(url: string, allowedDomains: string[], userAgent?: string): Promise<boolean> {
    const ua = userAgent ?? this.config.get<string>('scraper.userAgent') ?? 'DeepWebScraperBot';

    let origin: string;
    try {
      origin = new URL(url).origin;
    } catch {
      return false;
    }

    const robots = await this.getRobots(origin, allowedDomains);
    if (!robots) return true;

    const allowed = robots.isAllowed(url, ua);
    return allowed !== false;
  }

  private async getRobots(origin: string, allowedDomains: string[]): Promise<RobotsFile | null> {
    const cached = this.cache.get(origin);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return cached.robots;
    }

    const robotsUrl = `${origin}/robots.txt`;
    let robots: RobotsFile | null = null;

    try {
      const response = await this.http.request(robotsUrl, {
        maxBytes: 512 * 1024,
        timeoutMs: 10000,
        allowedDomains,
      });

      if (response.status === 200) {
        robots = robotsParser(robotsUrl, response.body);
      }
    } catch (error) {
      this.logger.debug(`robots.txt indisponible (${robotsUrl}) : ${(error as Error).message}`);
    }

    if (this.cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = this.cache.keys().next().value;
      if (oldest) this.cache.delete(oldest);
    }
    this.cache.set(origin, { robots, fetchedAt: Date.now() });

    return robots;
  }
}
