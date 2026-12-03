import { ForbiddenException, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Browser, BrowserContext, chromium, Page } from 'playwright';
import type { ProxyConnection } from '../../common/types/proxy';
import { UrlSafetyService } from '../../common/security/url-safety.service';

export interface LoginConfiguration {
  loginUrl?: string;
  usernameField?: string;
  passwordField?: string;
  username?: string;
  password?: string;
  submitSelector?: string;
  waitForSelector?: string;
}

export interface RenderOptions {
  url: string;
  allowedDomains: string[];
  headers?: Record<string, string>;
  cookies?: Record<string, string>;
  auth?: LoginConfiguration | null;
  waitFor?: { selector?: string; timeoutMs?: number };
  proxy?: ProxyConnection | null;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface RenderedPage {
  html: string;
  finalUrl: string;
  status: number;
}

const HOST_CACHE_TTL_MS = 60_000;

/**
 * Rendu de pages JavaScript via Playwright (Chromium).
 *
 * Securite :
 * - toutes les requetes du contexte sont interceptees : domaines autorises uniquement,
 *   adresses privees/reservees bloquees (protection SSRF, y compris via sous-ressources)
 * - aucun contournement de CAPTCHA ou de controle d'acces : une page protegee echoue
 * - concurrence bornee et contextes systematiquement fermes
 */
@Injectable()
export class PlaywrightService implements OnModuleDestroy {
  private readonly logger = new Logger(PlaywrightService.name);
  private browser: Browser | null = null;
  private launching: Promise<Browser> | null = null;
  private activeContexts = 0;
  private readonly waiters: Array<() => void> = [];
  private readonly hostCache = new Map<string, { safe: boolean; expiresAt: number }>();
  private readonly maxContexts: number;

  constructor(
    private readonly config: ConfigService,
    private readonly urlSafety: UrlSafetyService,
  ) {
    this.maxContexts = Math.max(1, this.config.get<number>('scraper.playwright.maxContexts') ?? 2);
  }

  async onModuleDestroy(): Promise<void> {
    await this.closeBrowser();
  }

  isBrowserConnected(): boolean {
    return Boolean(this.browser?.isConnected());
  }

  /** Rendu complet d'une page (avec authentification autorisee optionnelle). */
  async render(options: RenderOptions): Promise<RenderedPage> {
    const timeoutMs = options.timeoutMs ?? this.config.get<number>('scraper.timeoutMs') ?? 30000;
    const mainUrl = await this.urlSafety.assertSafeUrl(options.url, {
      allowedDomains: options.allowedDomains,
    });

    await this.acquire();

    let context: BrowserContext | null = null;

    try {
      const browser = await this.getBrowser();
      context = await browser.newContext({
        userAgent: this.config.get<string>('scraper.userAgent'),
        ignoreHTTPSErrors: false,
        javaScriptEnabled: true,
        viewport: { width: 1366, height: 900 },
        locale: 'fr-FR',
        ...(options.headers && Object.keys(options.headers).length > 0
          ? { extraHTTPHeaders: options.headers }
          : {}),
        ...(options.proxy ? { proxy: options.proxy } : {}),
      });

      context.setDefaultTimeout(Math.min(timeoutMs, 30000));

      if (options.cookies && Object.keys(options.cookies).length > 0) {
        await context.addCookies(
          Object.entries(options.cookies).map(([name, value]) => ({
            name,
            value,
            url: mainUrl.origin,
          })),
        );
      }

      await this.installRequestGuard(context, options.allowedDomains);

      const page = await context.newPage();
      const abortHandler = () => void page.close().catch(() => undefined);
      options.signal?.addEventListener('abort', abortHandler, { once: true });

      try {
        if (options.signal?.aborted) {
          throw new Error('Job annule');
        }

        const response = await page.goto(mainUrl.toString(), {
          waitUntil: 'domcontentloaded',
          timeout: timeoutMs,
        });

        if (options.auth?.loginUrl) {
          await this.performLogin(page, options.auth, timeoutMs);
        }

        const waitSelector = options.waitFor?.selector;
        const waitTimeout = Math.min(options.waitFor?.timeoutMs ?? 15000, timeoutMs);
        if (waitSelector) {
          await page.waitForSelector(waitSelector, { timeout: waitTimeout }).catch(() => undefined);
        } else {
          await page.waitForLoadState('networkidle', { timeout: waitTimeout }).catch(() => undefined);
        }

        const html = await page.content();
        const finalUrl = page.url();

        return {
          html,
          finalUrl,
          status: response?.status() ?? 0,
        };
      } finally {
        options.signal?.removeEventListener('abort', abortHandler);
      }
    } finally {
      if (context) {
        await context.close().catch(() => undefined);
      }
      this.release();
    }
  }

  /** Connexion autorisee a un site prive (identifiants fournis par le proprietaire). */
  private async performLogin(
    page: Page,
    auth: LoginConfiguration,
    timeoutMs: number,
  ): Promise<void> {
    if (!auth.loginUrl || !auth.usernameField || !auth.passwordField) {
      throw new ForbiddenException(
        'Configuration de connexion incomplete : loginUrl, usernameField et passwordField requis',
      );
    }
    if (auth.username === undefined || auth.password === undefined) {
      throw new ForbiddenException('Identifiants de connexion manquants');
    }

    this.logger.debug(`Connexion autorisee sur ${auth.loginUrl}`);
    await page.goto(auth.loginUrl, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    await page.fill(auth.usernameField, auth.username);
    await page.fill(auth.passwordField, auth.password);

    const submitSelector = auth.submitSelector ?? 'button[type="submit"], input[type="submit"]';
    await Promise.all([
      page
        .waitForLoadState('networkidle', { timeout: Math.min(timeoutMs, 15000) })
        .catch(() => undefined),
      page.click(submitSelector, { timeout: Math.min(timeoutMs, 15000) }),
    ]);

    if (auth.waitForSelector) {
      await page.waitForSelector(auth.waitForSelector, { timeout: Math.min(timeoutMs, 15000) });
    }
  }

  /**
   * Les reseaux prives ne sont autorises que si l'operateur a explicitement
   * active SCRAPER_ALLOW_PRIVATE_NETWORKS (developpement et tests uniquement).
   */
  private get allowPrivateNetworks(): boolean {
    return this.config.get<boolean>('scraper.allowPrivateNetworks') ?? false;
  }

  /** Bloque toute requete hors domaines autorises ou vers une adresse interne. */
  private async installRequestGuard(
    context: BrowserContext,
    allowedDomains: string[],
  ): Promise<void> {
    await context.route('**/*', async (route) => {
      const requestUrl = route.request().url();

      if (!/^https?:\/\//i.test(requestUrl)) {
        await route.continue();
        return;
      }

      try {
        const parsed = new URL(requestUrl);
        const allowPrivate = this.allowPrivateNetworks;
        this.urlSafety.assertDomainAllowed(parsed.hostname, allowedDomains);
        this.urlSafety.assertPublicLiteral(parsed.hostname, allowPrivate);
        await this.assertHostResolvesPublic(parsed.hostname, allowPrivate);
        await route.continue();
      } catch (error) {
        this.logger.warn(`Requete bloquee (${requestUrl}) : ${(error as Error).message}`);
        await route.abort('blockedbyclient');
      }
    });
  }

  private async assertHostResolvesPublic(hostname: string, allowPrivate = false): Promise<void> {
    if (allowPrivate) return;

    const cached = this.hostCache.get(hostname);
    if (cached && cached.expiresAt > Date.now()) {
      if (!cached.safe) throw new ForbiddenException(`Hote bloque : ${hostname}`);
      return;
    }

    try {
      await this.urlSafety.assertSafeUrl(`https://${hostname}/`, {
        allowedDomains: [hostname],
      });
      this.hostCache.set(hostname, { safe: true, expiresAt: Date.now() + HOST_CACHE_TTL_MS });
    } catch (error) {
      this.hostCache.set(hostname, { safe: false, expiresAt: Date.now() + HOST_CACHE_TTL_MS });
      throw error;
    }
  }

  private async getBrowser(): Promise<Browser> {
    if (this.browser?.isConnected()) return this.browser;

    if (!this.launching) {
      const headless = this.config.get<boolean>('scraper.playwright.headless') ?? true;
      const noSandbox = this.config.get<boolean>('scraper.playwright.noSandbox') ?? false;

      this.launching = chromium
        .launch({
          headless,
          args: [
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--no-first-run',
            ...(noSandbox ? ['--no-sandbox', '--disable-setuid-sandbox'] : []),
          ],
        })
        .then((browser) => {
          this.browser = browser;
          browser.on('disconnected', () => {
            this.browser = null;
            this.launching = null;
          });
          this.logger.log('Navigateur Chromium demarre (Playwright)');
          return browser;
        })
        .catch((error) => {
          this.launching = null;
          this.logger.error(`Echec du demarrage de Chromium : ${(error as Error).message}`);
          throw error;
        });
    }

    return this.launching;
  }

  async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close().catch(() => undefined);
      this.browser = null;
    }
    this.launching = null;
  }

  private async acquire(): Promise<void> {
    if (this.activeContexts < this.maxContexts) {
      this.activeContexts += 1;
      return;
    }
    await new Promise<void>((resolve) => this.waiters.push(resolve));
    this.activeContexts += 1;
  }

  private release(): void {
    this.activeContexts = Math.max(0, this.activeContexts - 1);
    const next = this.waiters.shift();
    if (next) next();
  }
}
