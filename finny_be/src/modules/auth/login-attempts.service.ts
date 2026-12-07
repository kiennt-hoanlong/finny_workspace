import { createHash } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { TEnv } from '../../config/env.schema';
import { REDIS_CLIENT } from '../../redis/redis.constants';

export interface ILoginAttempt {
  /** Above 0: no try is left, the password must not be checked. Seconds until one is. */
  lockedFor: number;
  /** Above 0: this is the last try, so a wrong password locks the address for this many seconds. */
  locksOnFailure: number;
}

/**
 * Limits how many passwords can be tried for one email address: LOGIN_MAX_ATTEMPTS, then nothing
 * for LOGIN_LOCK_MINUTES. Callers pass the address already normalised.
 *
 * A try is taken before the password is checked, in one Redis transaction, so requests that
 * arrive together cannot each see "not locked yet" and all get their password checked.
 */
@Injectable()
export class LoginAttemptsService {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly config: ConfigService<TEnv, true>,
  ) {}

  /** Takes one try. Call it before checking the password, and `reset` when the password was right. */
  async begin(email: string): Promise<ILoginAttempt> {
    const maxAttempts = this.config.get('LOGIN_MAX_ATTEMPTS', { infer: true });
    const lockSeconds = this.config.get('LOGIN_LOCK_MINUTES', { infer: true }) * 60;
    const key = this.key(email);

    // The counter lives LOGIN_LOCK_MINUTES from the first try (NX keeps later tries from extending it).
    const replies = await this.redis
      .multi()
      .incr(key)
      .expire(key, lockSeconds, 'NX')
      .ttl(key)
      .exec();
    const failure = replies?.find(([error]) => error !== null)?.[0];
    if (!replies || failure) {
      throw failure ?? new Error('Redis discarded the login attempt');
    }
    const count = Number(replies[0]?.[1]);
    const secondsLeft = Number(replies[2]?.[1]);

    if (count > maxAttempts) {
      // TTL is rounded to the second: 0 in the last half second of the lock, still a refusal.
      // Negative means the key has no expiry, which the EXPIRE above rules out.
      const lockedFor = secondsLeft >= 0 ? Math.max(1, secondsLeft) : lockSeconds;
      return { lockedFor, locksOnFailure: 0 };
    }
    if (count === maxAttempts) {
      // The lock that a wrong password now causes lasts its full length, counted from this try.
      await this.redis.expire(key, lockSeconds);
      return { lockedFor: 0, locksOnFailure: lockSeconds };
    }
    return { lockedFor: 0, locksOnFailure: 0 };
  }

  /** Forgets the tries taken so far: the password was right. */
  async reset(email: string): Promise<void> {
    await this.redis.del(this.key(email));
  }

  private key(email: string): string {
    return `login:attempts:${createHash('sha256').update(email).digest('hex')}`;
  }
}
