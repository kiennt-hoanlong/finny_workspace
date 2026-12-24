import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { z } from 'zod';
import { TEnv } from '../../config/env.schema';
import { REDIS_CLIENT } from '../../redis/redis.constants';
import { LoginAttemptsService } from './login-attempts.service';

export interface IRecentFailures {
  /** Wrong passwords of the email within the window, the one just recorded included. */
  count: number;
  /** From how many IP addresses. Only worked out once the count reaches the limit, 0 before. */
  addresses: number;
}

/** The shared client sets no limit of its own for a command Redis takes and never answers. */
const COMMAND_TIMEOUT_MS = 1000;

/** Redis tells the time, one clock for every instance. A failure stops counting past the window. */
const START_OF_WINDOW = `
  local time = redis.call('TIME')
  local now = time[1] * 1000 + math.floor(time[2] / 1000)
  local start = now - tonumber(ARGV[1])`;

const COUNT_SCRIPT = `${START_OF_WINDOW}
  return redis.call('ZCOUNT', KEYS[1], start, '+inf')`;

const RECORD_SCRIPT = `${START_OF_WINDOW}
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', '(' .. start)
  redis.call('ZADD', KEYS[1], now, ARGV[3])
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  local failures = redis.call('ZCARD', KEYS[1])
  local addresses = 0
  if failures >= tonumber(ARGV[2]) then
    local seen = {}
    for _, entry in ipairs(redis.call('ZRANGE', KEYS[1], 0, -1)) do
      local ip = string.match(entry, '^[^|]*')
      if not seen[ip] then
        seen[ip] = true
        addresses = addresses + 1
      end
    end
  end
  return { failures, addresses }`;

const countSchema = z.number().int().nonnegative();
const recordSchema = z.tuple([countSchema, countSchema]);

const keyOf = (emailHash: string): string => `login-failures:${emailHash}`;

/**
 * Wrong passwords typed at login per email, over every IP address, within the last hour (FIN-01
 * QT-05b). One sorted set per email in Redis: an entry `<ip>|<uuid>` per failure, scored by its
 * time. Each script runs whole, so failures that arrive together get different counts. Nothing
 * here locks: that is `LoginAttemptsService`, in Postgres, and losing Redis does not touch it.
 */
@Injectable()
export class LoginFailureWindowService {
  private readonly logger = new Logger(LoginFailureWindowService.name);

  private readonly limit: number;

  private readonly windowMs: number;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    config: ConfigService<TEnv, true>,
  ) {
    this.limit = config.get('LOGIN_ALERT_ATTEMPTS', { infer: true });
    this.windowMs = config.get('LOGIN_ALERT_WINDOW_MINUTES', { infer: true }) * 60_000;
  }

  /** Writes nothing. Throws when Redis fails or does not answer: login must not skip the check. */
  async count(emailHash: string): Promise<number> {
    const reply = await this.withinTimeout(
      this.redis.eval(COUNT_SCRIPT, 1, keyOf(emailHash), this.windowMs),
    );
    return countSchema.parse(reply);
  }

  /**
   * Adds one failure and counts, in one step. Throws like `count`. The entry is named here, so the
   * client sending the command again after a lost connection adds nothing twice.
   */
  async record(emailHash: string, ip: string): Promise<IRecentFailures> {
    const entry = `${ip}|${randomUUID()}`;
    const reply = await this.withinTimeout(
      this.redis.eval(RECORD_SCRIPT, 1, keyOf(emailHash), this.windowMs, this.limit, entry),
    );
    const [count, addresses] = recordSchema.parse(reply);
    return { count, addresses };
  }

  /**
   * The other half of `LoginAttemptsService.clear` and `removeLocks` (QT-05 h): call it once their
   * transaction is saved, never inside it. Never throws, as the change it follows stands: at worst
   * the emails keep being answered late until their failures are an hour old.
   */
  async forget(emails: string[]): Promise<void> {
    const hashes = emails.map((email) => LoginAttemptsService.hashEmail(email));
    try {
      await this.withinTimeout(this.redis.del(...hashes.map(keyOf)));
    } catch (error) {
      this.logger.error(
        `Recent login failures not removed for ${hashes.join(', ')}: ${error instanceof Error ? error.message : 'failed'}`,
      );
    }
  }

  private async withinTimeout<T>(command: Promise<T>): Promise<T> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`Redis did not answer within ${COMMAND_TIMEOUT_MS} ms`));
      }, COMMAND_TIMEOUT_MS);
    });
    try {
      return await Promise.race([command, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }
}
