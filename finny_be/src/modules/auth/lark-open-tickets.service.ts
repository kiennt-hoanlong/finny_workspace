import { randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../redis/redis.constants';

/** Long enough to type a password, short enough that a ticket left on a screen means little. */
const TTL_SECONDS = 60 * 60;
const PREFIX = 'lark-open:ticket:';

/**
 * FIN-04 "Phiên mở qua tài khoản Lark cũ": a session opened inside Lark records the Lark account
 * that had Finny open, also when the person typed their password. Lark names that account before
 * the login screen shows; this ticket carries it to the login that follows. It names a Lark
 * account and nothing else: it signs nobody in.
 */
@Injectable()
export class LarkOpenTicketsService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async issue(larkOpenId: string): Promise<string> {
    const ticket = randomBytes(32).toString('base64url');
    await this.redis.set(`${PREFIX}${ticket}`, larkOpenId, 'EX', TTL_SECONDS);
    return ticket;
  }

  /** The Lark account of a ticket; `null` for one that is unknown or has run out. */
  read(ticket: string): Promise<string | null> {
    return this.redis.get(`${PREFIX}${ticket}`);
  }
}
