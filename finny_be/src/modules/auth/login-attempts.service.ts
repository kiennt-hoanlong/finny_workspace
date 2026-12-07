import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { TEnv } from '../../config/env.schema';
import { REDIS_CLIENT } from '../../redis/redis.constants';

/** Counts failed logins per email address. Callers pass the address already normalised. */
@Injectable()
export class LoginAttemptsService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly config: ConfigService<TEnv, true>,
  ) {}

  /** Seconds left on the lock, or 0 when the email is not locked. */
  async getLockSeconds(email: string): Promise<number> {
    const ttl = await this.redis.ttl(this.lockKey(email));
    return ttl > 0 ? ttl : 0;
  }

  /** Records a failure and returns the lock duration in seconds if this failure triggered a lock, else 0. */
  async registerFailure(email: string): Promise<number> {
    const maxAttempts = this.config.get('LOGIN_MAX_ATTEMPTS', { infer: true });
    const lockSeconds = this.config.get('LOGIN_LOCK_MINUTES', { infer: true }) * 60;
    const failKey = this.failKey(email);

    const results = await this.redis
      .multi()
      .incr(failKey)
      .expire(failKey, lockSeconds, 'NX')
      .exec();
    const count = Number(results?.[0]?.[1] ?? 0);

    if (count >= maxAttempts) {
      await this.redis.multi().set(this.lockKey(email), '1', 'EX', lockSeconds).del(failKey).exec();
      return lockSeconds;
    }
    return 0;
  }

  async reset(email: string): Promise<void> {
    await this.redis.del(this.failKey(email), this.lockKey(email));
  }

  private failKey(email: string): string {
    return `login:fail:${this.hash(email)}`;
  }

  private lockKey(email: string): string {
    return `login:lock:${this.hash(email)}`;
  }

  private hash(email: string): string {
    return createHash('sha256').update(email).digest('hex');
  }
}
