import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JobStatus, LogLevel } from '@prisma/client';
import { MetricsService } from '../common/metrics/metrics.service';
import type { ProxyConnection } from '../common/types/proxy';
import { contentFingerprint } from '../common/utils/hash.util';
import { JobControlService } from '../jobs/job-control.service';
import { JobsService } from '../jobs/jobs.service';
import { ProxiesService } from '../proxies/proxies.service';
import { ResultsService, ResultInput } from '../results/results.service';
import { TargetsService } from '../targets/targets.service';
import type { ExtractorConfig } from './extraction/extraction.types';
import { ExtractorEngine } from './extraction/extractor-engine';
import { toEngineRules } from './extraction/rule-mapper';
import { PageFetcherService } from './fetching/page-fetcher.service';

interface CrawlEntry {
  url: string;
  depth: number;
  isPagination: boolean;
}

interface RunStats {
  pagesScraped: number;
  itemsScraped: number;
  duplicatesSkipped: number;
}

const PAUSE_POLL_MS = 2000;
const MAX_CONSECUTIVE_ERRORS = 5;

/**
 * Moteur central de scraping.
 *
 * - navigation limitee aux domaines autorises et a robots.txt
 * - rendu statique (Cheerio) ou dynamique (Playwright) selon analyse
 * - extraction par regles, normalisation, validation, deduplication
 * - pagination et suivi de liens bornes par la profondeur et le nombre de pages
 * - pause/reprise/annulation cooperatives entre deux pages
 */
@Injectable()
export class ScraperService {
  private readonly logger = new Logger(ScraperService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly jobs: JobsService,
    private readonly results: ResultsService,
    private readonly targets: TargetsService,
    private readonly proxies: ProxiesService,
    private readonly fetcher: PageFetcherService,
    private readonly engine: ExtractorEngine,
    private readonly control: JobControlService,
    private readonly metrics: MetricsService,
  ) {}

  async run(jobId: string): Promise<void> {
    const job = await this.jobs.getExecutionContext(jobId);

    if (job.status === JobStatus.CANCELLED) {
      this.logger.warn(`Job ${jobId} annule avant demarrage`);
      return;
    }

    const maxDurationMs =
      this.config.get<number>('scraper.maxDurationMs') ?? 30 * 60 * 1000;
    const startedAt = Date.now();

    const config = (job.extractor.config ?? {}) as ExtractorConfig;
    const rules = toEngineRules(job.extractor.rules);

    if (rules.length === 0) {
      await this.jobs.fail(jobId, "L'extracteur ne contient aucune regle");
      return;
    }

    const access = await this.targets.getAccessConfig(job.targetId);
    const proxy: ProxyConnection | null = job.proxyId
      ? await this.proxies.getConnection(job.proxyId)
      : null;

    const maxPages = Math.min(
      job.maxPages ?? job.target.maxPages,
      job.target.maxPages,
      this.config.get<number>('scraper.maxPagesPerJob') ?? 2000,
    );
    const maxDepth = Math.min(job.maxDepth ?? job.target.maxDepth, job.target.maxDepth);
    const paginationLimit = Math.min(config.pagination?.maxPages ?? maxPages, maxPages);

    const stats: RunStats = { pagesScraped: 0, itemsScraped: 0, duplicatesSkipped: 0 };
    const visited = new Set<string>();
    const queue: CrawlEntry[] = [{ url: job.target.url, depth: 0, isPagination: false }];
    let paginationPages = 0;
    let consecutiveErrors = 0;
    let cancelled = false;

    await this.jobs.markRunning(jobId);
    await this.jobs.log(jobId, LogLevel.INFO, 'Demarrage du scraping', {
      target: job.target.url,
      type: job.target.type,
      maxPages,
      maxDepth,
      render: Boolean(config.dynamic),
      proxy: proxy ? proxy.server : null,
    });

    try {
      while (queue.length > 0 && stats.pagesScraped < maxPages) {
        if (Date.now() - startedAt > maxDurationMs) {
          throw new Error(
            `Duree maximale du job depassee (${Math.round(maxDurationMs / 60000)} minutes)`,
          );
        }

        const controlState = await this.awaitRunnable(jobId);
        if (controlState === 'cancelled') {
          cancelled = true;
          break;
        }

        const entry = queue.shift() as CrawlEntry;
        if (visited.has(entry.url)) continue;
        visited.add(entry.url);

        if (entry.isPagination) {
          if (paginationPages >= paginationLimit) continue;
          paginationPages += 1;
        }

        let page;
        try {
          page = await this.fetcher.fetch({
            url: entry.url,
            target: job.target,
            access,
            config,
            proxy,
          });
          consecutiveErrors = 0;
          this.metrics.increment('dws_scrape_requests_total', {
            target: job.target.type,
            rendered: String(page.rendered),
          });
        } catch (error) {
          consecutiveErrors += 1;
          const message = (error as Error).message;
          this.metrics.increment('dws_scrape_errors_total', { reason: 'fetch' });
          await this.jobs.log(jobId, LogLevel.WARN, `Page ignoree : ${entry.url}`, { message });

          if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
            throw new Error(
              `Echec apres ${MAX_CONSECUTIVE_ERRORS} pages consecutives : ${message}`,
            );
          }
          continue;
        }

        stats.pagesScraped += 1;

        const extraction = this.engine.extract(page.html, page.finalUrl, rules, config);
        const batch: ResultInput[] = [];
        const seenHashes = new Set<string>();

        for (const item of extraction.items) {
          const hash = contentFingerprint(item.data);
          if (seenHashes.has(hash)) {
            stats.duplicatesSkipped += 1;
            continue;
          }
          seenHashes.add(hash);
          batch.push({ url: page.finalUrl, contentHash: hash, data: item.data });
        }

        if (batch.length > 0) {
          const saved = await this.results.saveBatch(jobId, job.targetId, batch);
          stats.itemsScraped += saved.inserted;
          stats.duplicatesSkipped += saved.duplicates;
        }

        this.enqueueDiscoveredLinks(
          queue,
          visited,
          extraction.links,
          entry,
          maxDepth,
        );

        if (extraction.nextPageUrl && entry.depth <= maxDepth) {
          queue.push({ url: extraction.nextPageUrl, depth: entry.depth, isPagination: true });
        }

        await this.jobs.log(jobId, LogLevel.DEBUG, `Page extraite : ${page.finalUrl}`, {
          rendered: page.rendered,
          items: extraction.items.length,
          skippedItems: extraction.skippedItems,
          links: extraction.links.length,
          nextPage: extraction.nextPageUrl,
          ruleDiagnostics: extraction.diagnostics.filter((diagnostic) => diagnostic.errors.length > 0),
        });

        await this.jobs.updateProgress(jobId, {
          ...stats,
          progress: Math.min(99, (stats.pagesScraped / Math.max(maxPages, 1)) * 100),
        });

        if (job.target.requestDelayMs > 0) {
          await this.sleep(job.target.requestDelayMs);
        }
      }

      if (cancelled) {
        await this.jobs.log(jobId, LogLevel.WARN, 'Scraping interrompu (annulation demandee)');
        return;
      }

      await this.jobs.complete(jobId, stats);
      this.metrics.increment('dws_jobs_total', { status: 'COMPLETED' });
    } catch (error) {
      const message = (error as Error).message;
      this.logger.error(`Job ${jobId} echoue : ${message}`);
      await this.jobs.fail(jobId, message);
      this.metrics.increment('dws_jobs_total', { status: 'FAILED' });
    }
  }

  /** Attend la reprise si le job est en pause ; signale une annulation. */
  private async awaitRunnable(jobId: string): Promise<'run' | 'cancelled'> {
    for (;;) {
      const state = await this.control.getState(jobId);
      if (state.cancelled) return 'cancelled';
      if (!state.paused) return 'run';
      await this.sleep(PAUSE_POLL_MS);
    }
  }

  private enqueueDiscoveredLinks(
    queue: CrawlEntry[],
    visited: Set<string>,
    links: string[],
    entry: CrawlEntry,
    maxDepth: number,
  ): void {
    if (entry.depth >= maxDepth || links.length === 0) return;

    for (const link of links) {
      if (visited.has(link)) continue;
      queue.push({ url: link, depth: entry.depth + 1, isPagination: false });
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
