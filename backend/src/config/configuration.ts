export type ProcessMode = 'all' | 'api' | 'worker';

const toInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toBool = (value: string | undefined, fallback: boolean): boolean => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

const toList = (value: string | undefined): string[] => {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
};

/**
 * Redis accepte soit une URL complete (REDIS_URL, pratique en production),
 * soit les variables separees REDIS_HOST / REDIS_PORT / REDIS_PASSWORD / REDIS_DB.
 */
function buildRedisConfig() {
  const url = process.env.REDIS_URL?.trim();
  let host = process.env.REDIS_HOST ?? 'localhost';
  let port = toInt(process.env.REDIS_PORT, 6379);
  let password = process.env.REDIS_PASSWORD || undefined;
  let db = toInt(process.env.REDIS_DB, 0);

  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.hostname) host = parsed.hostname;
      if (parsed.port) port = Number(parsed.port);
      if (parsed.password) password = decodeURIComponent(parsed.password);
      const path = parsed.pathname.replace(/^\//, '');
      if (path) {
        const parsedDb = Number(path);
        if (Number.isInteger(parsedDb) && parsedDb >= 0) db = parsedDb;
      }
    } catch {
      // URL invalide : les variables separees restent utilisees
    }
  }

  return { url, host, port, password, db };
}

/**
 * Configuration applicative typee, chargee depuis l'environnement.
 * Aucune valeur sensible n'est journalisee par ce module.
 */
export default () => {
  const processMode = (process.env.PROCESS_MODE ?? 'all').toLowerCase() as ProcessMode;
  const corsOrigins = toList(process.env.CORS_ORIGINS);

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    isProduction: (process.env.NODE_ENV ?? 'development') === 'production',
    processMode: (['all', 'api', 'worker'] as string[]).includes(processMode) ? processMode : 'all',
    port: toInt(process.env.PORT, 3000),
    apiPrefix: process.env.API_PREFIX ?? 'api/v1',
    cors: {
      origins: corsOrigins.length > 0 ? corsOrigins : ['http://localhost:5173'],
    },
    swagger: {
      enabled: toBool(process.env.SWAGGER_ENABLED, true),
      path: process.env.SWAGGER_PATH ?? 'docs',
    },
    logLevel: process.env.LOG_LEVEL ?? 'info',
    database: {
      url: process.env.DATABASE_URL ?? '',
    },
    redis: buildRedisConfig(),
    jwt: {
      accessSecret: process.env.JWT_ACCESS_SECRET ?? '',
      refreshSecret: process.env.JWT_REFRESH_SECRET ?? '',
      accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
      refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
      issuer: process.env.JWT_ISSUER ?? 'deepwebscraper',
      audience: process.env.JWT_AUDIENCE ?? 'deepwebscraper-api',
    },
    security: {
      encryptionKey: process.env.ENCRYPTION_KEY ?? '',
      throttleTtlSeconds: toInt(process.env.THROTTLE_TTL_SECONDS, 60),
      throttleLimit: toInt(process.env.THROTTLE_LIMIT, 120),
      authThrottleLimit: toInt(process.env.AUTH_THROTTLE_LIMIT, 10),
      authThrottleTtlSeconds: toInt(process.env.AUTH_THROTTLE_TTL_SECONDS, 60),
      maxFailedAttempts: toInt(process.env.AUTH_MAX_FAILED_ATTEMPTS, 5),
      lockoutMinutes: toInt(process.env.AUTH_LOCKOUT_MINUTES, 15),
    },
    scraper: {
      userAgent:
        process.env.SCRAPER_USER_AGENT ?? 'DeepWebScraperBot/1.0 (+https://example.com/bot)',
      timeoutMs: toInt(process.env.SCRAPER_TIMEOUT_MS, 30000),
      maxConcurrency: toInt(process.env.SCRAPER_MAX_CONCURRENCY, 3),
      maxPagesPerJob: toInt(process.env.SCRAPER_MAX_PAGES_PER_JOB, 2000),
      maxDurationMs: toInt(process.env.SCRAPER_MAX_DURATION_MS, 30 * 60 * 1000),
      workerConcurrency: toInt(process.env.SCRAPER_WORKER_CONCURRENCY, 2),
      allowPrivateNetworks: toBool(process.env.SCRAPER_ALLOW_PRIVATE_NETWORKS, false),
      playwright: {
        headless: toBool(process.env.PLAYWRIGHT_HEADLESS, true),
        maxContexts: toInt(process.env.PLAYWRIGHT_MAX_CONTEXTS, 2),
        noSandbox: toBool(process.env.PLAYWRIGHT_NO_SANDBOX, false),
      },
    },
    webhook: {
      timeoutMs: toInt(process.env.WEBHOOK_TIMEOUT_MS, 10000),
      maxAttempts: toInt(process.env.WEBHOOK_MAX_ATTEMPTS, 3),
    },
  };
};

export type AppConfiguration = ReturnType<typeof import('./configuration').default>;
