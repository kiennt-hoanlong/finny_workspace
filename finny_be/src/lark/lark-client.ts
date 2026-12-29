import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { TEnv } from '../config/env.schema';
import { ELarkFailure, LarkError } from './lark-error';

// A key reset on Lark leaves the tokens already issued valid for up to two hours: a token is
// replaced well before that, so a wrong key shows within half an hour.
const TOKEN_MAX_AGE_MS = 30 * 60_000;
const TOKEN_EXPIRY_MARGIN_MS = 60_000;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR = 500;

const TOKEN_PATH = '/open-apis/auth/v3/tenant_access_token/internal';

/** Lark limits how often the app may call: the request did nothing and may be made again. */
const NOT_NOW_CODES: ReadonlySet<number> = new Set([230020, 99991400]);

/**
 * Lark's own server errors, and a send whose `uuid` another request is still handling: whether
 * the request was done is not known.
 */
const UNSURE_CODES: ReadonlySet<number> = new Set([1500, 1503, 2200, 5000, 10500, 230049]);

/** The token is missing or no longer accepted: a new one is taken and the request made again. */
const REJECTED_TOKEN_CODES: ReadonlySet<number> = new Set([99991661, 99991663, 99991668]);

/** The app is not allowed to do this: a scope it was not given, or the bot is switched off. */
const PERMISSION_CODES: ReadonlySet<number> = new Set([99991672, 230006]);

/** Errors of the network that say the request never reached Lark. */
const NO_CONNECTION_CODES: ReadonlySet<string> = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
]);

export const larkAnswerSchema = z.object({
  code: z.number().default(0),
  msg: z.string().default(''),
});

type TAnswerSchema = z.ZodType<{ code: number; msg: string }>;

const tokenSchema = larkAnswerSchema.extend({
  tenant_access_token: z.string().optional(),
  expire: z.number().optional(),
});

interface IToken {
  value: string;
  takenAt: number;
  expiresAt: number;
}

export interface ILarkRequest<TSchema extends TAnswerSchema> {
  method: 'GET' | 'POST';
  path: string;
  body?: Record<string, unknown>;
  schema: TSchema;
  /** `app`: as the Finny app (the default). A string: as the user this access token is of. */
  as?: 'app' | 'nobody' | { userToken: string };
}

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** Node puts the error of the socket under `cause`. */
const networkCodeOf = (error: unknown): string | null => {
  const { cause } = (error ?? {}) as { cause?: { code?: unknown } };
  return typeof cause?.code === 'string' ? cause.code : null;
};

/**
 * The requests to the Lark Open Platform: the tenant access token of the Finny app, a bounded
 * wait, and every failure told as a `LarkError` whose kind says what may be done next. It knows no
 * endpoint but the one of the token.
 */
@Injectable()
export class LarkClient {
  readonly baseUrl: string;

  readonly appId: string;

  private readonly appSecret: string;

  private token: IToken | null = null;

  private pendingToken: Promise<IToken> | null = null;

  /** FIN-04 "Chờ phản hồi của Lark": ten seconds unless set otherwise. */
  private readonly timeoutMs: number;

  constructor(config: ConfigService<TEnv, true>) {
    this.baseUrl = config.get('LARK_BASE_URL', { infer: true });
    this.appId = config.get('LARK_APP_ID', { infer: true }) ?? '';
    this.appSecret = config.get('LARK_APP_SECRET', { infer: true }) ?? '';
    this.timeoutMs = config.get('LARK_TIMEOUT_SECONDS', { infer: true }) * 1000;
  }

  /** Whether the app id and its secret are set: without them nothing can be asked. */
  get isConfigured(): boolean {
    return this.appId !== '' && this.appSecret !== '';
  }

  /** What an OAuth exchange sends in the body in place of a token. */
  get credentials(): { client_id: string; client_secret: string } {
    this.assertConfigured();
    return { client_id: this.appId, client_secret: this.appSecret };
  }

  /** Takes a token, which proves that Lark accepts the app id and its secret. */
  async verify(): Promise<void> {
    this.token = null;
    await this.findToken();
  }

  /**
   * Makes the request and answers what Lark said when its code is 0. A token Lark no longer
   * accepts is replaced and the request made once more: Lark refused it, so nothing was done.
   */
  async call<TSchema extends TAnswerSchema>(
    request: ILarkRequest<TSchema>,
  ): Promise<z.output<TSchema>> {
    const answer = await this.callOnce(request);
    if (answer.code === 0) {
      return answer;
    }
    if ((request.as ?? 'app') === 'app' && REJECTED_TOKEN_CODES.has(answer.code)) {
      this.token = null;
      const second = await this.callOnce(request);
      if (second.code === 0) {
        return second;
      }
      throw this.refusal(second.code, second.msg);
    }
    throw this.refusal(answer.code, answer.msg);
  }

  private async callOnce<TSchema extends TAnswerSchema>({
    method,
    path,
    body,
    schema,
    as = 'app',
  }: ILarkRequest<TSchema>): Promise<z.output<TSchema>> {
    let bearer: string | undefined;
    if (as === 'app') {
      bearer = (await this.findToken()).value;
    } else if (as !== 'nobody') {
      bearer = as.userToken;
    }
    return this.exchange(method, path, body, schema, bearer, ELarkFailure.Silent);
  }

  private assertConfigured(): void {
    if (!this.isConfigured) {
      throw new LarkError(
        'Lark is not set up: LARK_APP_ID and LARK_APP_SECRET are missing',
        ELarkFailure.NotConfigured,
      );
    }
  }

  /** One request for a token at a time: the calls that wait for it share the answer. */
  private async findToken(): Promise<IToken> {
    this.assertConfigured();
    const now = Date.now();
    if (
      this.token &&
      now - this.token.takenAt < TOKEN_MAX_AGE_MS &&
      now < this.token.expiresAt - TOKEN_EXPIRY_MARGIN_MS
    ) {
      return this.token;
    }
    this.pendingToken ??= this.requestToken().finally(() => {
      this.pendingToken = null;
    });
    this.token = await this.pendingToken;
    return this.token;
  }

  private async requestToken(): Promise<IToken> {
    const takenAt = Date.now();
    // Asking for a token changes nothing: no answer means the request that needed it never left.
    const answer = await this.exchange(
      'POST',
      TOKEN_PATH,
      { app_id: this.appId, app_secret: this.appSecret },
      tokenSchema,
      undefined,
      ELarkFailure.Unreachable,
    );
    if (answer.code !== 0 || !answer.tenant_access_token) {
      if (NOT_NOW_CODES.has(answer.code) || UNSURE_CODES.has(answer.code)) {
        throw new LarkError(
          `Lark ${answer.code}: ${answer.msg}`,
          ELarkFailure.Unreachable,
          answer.code,
        );
      }
      throw new LarkError(
        `Lark ${answer.code}: ${answer.msg}`,
        ELarkFailure.Credentials,
        answer.code,
      );
    }
    return {
      value: answer.tenant_access_token,
      takenAt,
      expiresAt: takenAt + (answer.expire ?? 0) * 1000,
    };
  }

  private refusal(code: number, message: string): LarkError {
    let kind: LarkError['kind'] = ELarkFailure.Refused;
    if (REJECTED_TOKEN_CODES.has(code)) {
      kind = ELarkFailure.Credentials;
    } else if (PERMISSION_CODES.has(code)) {
      kind = ELarkFailure.Permission;
    } else if (NOT_NOW_CODES.has(code)) {
      kind = ELarkFailure.Unreachable;
    } else if (UNSURE_CODES.has(code)) {
      kind = ELarkFailure.Silent;
    }
    return new LarkError(`Lark ${code}: ${message}`, kind, code);
  }

  /**
   * One HTTP exchange, bounded as a whole. `whenUnanswered` is what a missing answer means for
   * this request: `silent` for one that may have been done, `unreachable` for one that changes
   * nothing.
   */
  private async exchange<TSchema extends TAnswerSchema>(
    method: 'GET' | 'POST',
    path: string,
    body: Record<string, unknown> | undefined,
    schema: TSchema,
    bearer: string | undefined,
    whenUnanswered: typeof ELarkFailure.Silent | typeof ELarkFailure.Unreachable,
  ): Promise<z.output<TSchema>> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, this.timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          ...(bearer === undefined ? {} : { Authorization: `Bearer ${bearer}` }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
      });
      return await this.read(response, schema, whenUnanswered);
    } catch (error) {
      if (error instanceof LarkError) {
        throw error;
      }
      if (controller.signal.aborted) {
        throw new LarkError(`Lark did not answer within ${this.timeoutMs} ms`, whenUnanswered);
      }
      const code = networkCodeOf(error);
      const isNotConnected = code !== null && NO_CONNECTION_CODES.has(code);
      throw new LarkError(
        code ? `${reasonOf(error)} (${code})` : reasonOf(error),
        isNotConnected ? ELarkFailure.Unreachable : whenUnanswered,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  /** The answer of Lark, read whatever the HTTP status: Lark puts its code in the body. */
  private async read<TSchema extends TAnswerSchema>(
    response: Response,
    schema: TSchema,
    whenUnanswered: typeof ELarkFailure.Silent | typeof ELarkFailure.Unreachable,
  ): Promise<z.output<TSchema>> {
    const text = await response.text();
    if (response.status === HTTP_TOO_MANY_REQUESTS) {
      throw new LarkError('Lark answered 429: too many requests', ELarkFailure.Unreachable);
    }
    let parsed: ReturnType<TSchema['safeParse']> | null = null;
    try {
      parsed = schema.safeParse(JSON.parse(text)) as ReturnType<TSchema['safeParse']>;
    } catch {
      // A proxy in front of Lark may answer with a page: the status says enough.
    }
    if (!parsed?.success) {
      throw new LarkError(
        `Lark answered ${response.status} with nothing to read`,
        response.status >= HTTP_SERVER_ERROR ? whenUnanswered : ELarkFailure.Refused,
      );
    }
    const answer = parsed.data as z.output<TSchema>;
    if (answer.code !== 0 && response.status >= HTTP_SERVER_ERROR) {
      throw new LarkError(`Lark ${answer.code}: ${answer.msg}`, whenUnanswered, answer.code);
    }
    return answer;
  }
}
