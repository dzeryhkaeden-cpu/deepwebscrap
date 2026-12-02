import { Injectable } from '@nestjs/common';
import { RedisService } from '../common/redis/redis.service';

export interface JobControlState {
  paused: boolean;
  cancelled: boolean;
  updatedAt: string;
}

const CONTROL_PREFIX = 'dws:job:control:';
const CONTROL_TTL_SECONDS = 60 * 60 * 24;

/**
 * Signal de controle cooperatif des jobs.
 * Le worker consulte cet etat entre deux pages pour appliquer pause/annulation.
 */
@Injectable()
export class JobControlService {
  constructor(private readonly redis: RedisService) {}

  private key(jobId: string): string {
    return `${CONTROL_PREFIX}${jobId}`;
  }

  async getState(jobId: string): Promise<JobControlState> {
    const state = await this.redis.getJson<JobControlState>(this.key(jobId));
    return state ?? { paused: false, cancelled: false, updatedAt: new Date().toISOString() };
  }

  async pause(jobId: string): Promise<void> {
    await this.write(jobId, { paused: true, cancelled: false });
  }

  async resume(jobId: string): Promise<void> {
    await this.write(jobId, { paused: false, cancelled: false });
  }

  async cancel(jobId: string): Promise<void> {
    await this.write(jobId, { paused: false, cancelled: true });
  }

  async clear(jobId: string): Promise<void> {
    await this.redis.delete(this.key(jobId));
  }

  private async write(jobId: string, state: { paused: boolean; cancelled: boolean }): Promise<void> {
    await this.redis.setJson(
      this.key(jobId),
      { ...state, updatedAt: new Date().toISOString() },
      CONTROL_TTL_SECONDS,
    );
  }
}
