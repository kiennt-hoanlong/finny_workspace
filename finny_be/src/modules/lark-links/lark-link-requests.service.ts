import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { z } from 'zod';
import { REDIS_CLIENT } from '../../redis/redis.constants';

/** How long the person has to sign in to Lark, and then to confirm what Lark answered. */
const TTL_SECONDS = 10 * 60;

const STATE_PREFIX = 'lark-link:state:';
const CANDIDATE_PREFIX = 'lark-link:candidate:';

const ownerSchema = z.object({ userId: z.string(), sessionId: z.string() });
const startedSchema = ownerSchema.extend({ codeVerifier: z.string() });
const candidateSchema = ownerSchema.extend({
  openId: z.string(),
  unionId: z.string(),
  displayName: z.string(),
  email: z.string().nullable(),
});

export type TStartedLink = z.infer<typeof startedSchema>;
export type TLinkCandidate = z.infer<typeof candidateSchema>;

export interface INewLinkRequest {
  state: string;
  /** PKCE, method S256: Lark gets the challenge now and the verifier with the code. */
  codeChallenge: string;
}

const randomToken = (): string => randomBytes(32).toString('base64url');

/**
 * What a linking round keeps between its steps (FIN-04 UC-03, steps 3 to 6), in Redis for ten
 * minutes: the `state` that ties Lark's answer to the session that asked, and then the account
 * Lark named, until the person confirms it. Each is read once: reading takes it away, so an
 * answer or a confirmation cannot be used twice.
 */
@Injectable()
export class LarkLinkRequestsService {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async start(owner: z.infer<typeof ownerSchema>): Promise<INewLinkRequest> {
    const state = randomToken();
    const codeVerifier = randomToken();
    const started: TStartedLink = { ...owner, codeVerifier };
    await this.redis.set(`${STATE_PREFIX}${state}`, JSON.stringify(started), 'EX', TTL_SECONDS);
    return {
      state,
      codeChallenge: createHash('sha256').update(codeVerifier).digest('base64url'),
    };
  }

  /** The request `state` belongs to, once; `null` when there is none, or none any more. */
  async takeStarted(state: string): Promise<TStartedLink | null> {
    return this.take(`${STATE_PREFIX}${state}`, startedSchema);
  }

  /** Keeps the account Lark named and answers the token that confirms it. */
  async keepCandidate(candidate: TLinkCandidate): Promise<string> {
    const token = randomToken();
    await this.redis.set(
      `${CANDIDATE_PREFIX}${token}`,
      JSON.stringify(candidate),
      'EX',
      TTL_SECONDS,
    );
    return token;
  }

  async takeCandidate(token: string): Promise<TLinkCandidate | null> {
    return this.take(`${CANDIDATE_PREFIX}${token}`, candidateSchema);
  }

  private async take<T>(key: string, schema: z.ZodType<T>): Promise<T | null> {
    const raw = await this.redis.getdel(key);
    if (raw === null) {
      return null;
    }
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  }
}
