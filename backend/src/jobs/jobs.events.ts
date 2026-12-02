export const JOB_EVENTS = {
  completed: 'job.completed',
  failed: 'job.failed',
} as const;

export interface JobCompletedEvent {
  jobId: string;
  scheduleId: string | null;
  userId: string;
  itemsScraped: number;
}

export interface JobFailedEvent {
  jobId: string;
  scheduleId?: string | null;
  reason: string;
}
