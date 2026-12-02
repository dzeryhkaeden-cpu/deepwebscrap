export const SCRAPE_QUEUE = 'scrape';
export const SCRAPE_JOB_NAME = 'scrape-run';

/** Priorites BullMQ (1 = plus prioritaire, 4 = plus basse). */
export const PRIORITY_MAP: Record<string, number> = {
  CRITICAL: 1,
  HIGH: 2,
  NORMAL: 3,
  LOW: 4,
};
