import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { TEnv } from '../config/env.schema';
import { LarkError } from './lark-error';

/** How a message names who it is for (the `receive_id_type` of the Lark API). */
export const ELarkReceiveIdType = {
  Email: 'email',
  OpenId: 'open_id',
  UnionId: 'union_id',
} as const;

export type TLarkReceiveIdType = (typeof ELarkReceiveIdType)[keyof typeof ELarkReceiveIdType];

export interface ILarkTextMessage {
  receiveIdType: TLarkReceiveIdType;
  receiveId: string;
  text: string;
  /**
   * The same value on two sends means one message: within an hour Lark answers the second send
   * as the first instead of posting again. At most 50 characters.
   */
  uuid?: string;
}

// FIN-04 "Các số cài đặt sẵn": Finny waits ten seconds for Lark.
const LARK_TIMEOUT_MS = 10_000;
// A key reset on Lark leaves the tokens already issued valid for up to two hours: a token is
// replaced well before that, so a wrong key shows within half an hour.
const TOKEN_MAX_AGE_MS = 30 * 60_000;
const TOKEN_EXPIRY_MARGIN_MS = 60_000;
const UUID_MAX_LENGTH = 50;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR = 500;

const TOKEN_PATH = '/open-apis/auth/v3/tenant_access_token/internal';
const MESSAGES_PATH = '/open-apis/im/v1/messages';

/**
 * Codes with which Lark says "not now": its general server errors, the frequency limits, and a
 * send whose `uuid` is still being handled by another request. Any other code answers the same
 * way next time.
 */
const RETRYABLE_CODES: ReadonlySet<number> = new Set([
  1500, 1503, 2200, 5000, 10500, 230020, 230049,
]);

/** The token is missing or no longer accepted: the next request takes a new one. */
const REJECTED_TOKEN_CODES: ReadonlySet<number> = new Set([99991661, 99991663]);

const answerSchema = z.object({ code: z.number(), msg: z.string().default('') });
const tokenSchema = answerSchema.extend({
  tenant_access_token: z.string().optional(),
  expire: z.number().optional(),
});
const messageSchema = answerSchema.extend({
  data: z.object({ message_id: z.string() }).optional(),
});

interface IToken {
  value: string;
  takenAt: number;
  expiresAt: number;
}

/** Too many requests and server errors pass, whatever the code in the body. */
const isRetryableStatus = (status: number): boolean =>
  status === HTTP_TOO_MANY_REQUESTS || status >= HTTP_SERVER_ERROR;

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Talks to the Lark Open Platform as the Finny app: a tenant access token, and messages of the
 * app to one person. It knows nothing of Finny's notices; every call waits a bounded time and
 * fails with a `LarkError`.
 */
@Injectable()
export class LarkService {
  private readonly baseUrl: string;

  private readonly appId: string;

  private readonly appSecret: string;

  private token: IToken | null = null;

  private pendingToken: Promise<IToken> | null = null;

  constructor(config: ConfigService<TEnv, true>) {
    this.baseUrl = config.get('LARK_BASE_URL', { infer: true });
    this.appId = config.get('LARK_APP_ID', { infer: true }) ?? '';
    this.appSecret = config.get('LARK_APP_SECRET', { infer: true }) ?? '';
  }

  /** Whether the app id and its secret are set: without them nothing can be sent. */
  get isConfigured(): boolean {
    return this.appId !== '' && this.appSecret !== '';
  }

  /** Posts a text message of the app to one person. Answers the id Lark gave the message. */
  async sendText({
    receiveIdType,
    receiveId,
    text,
    uuid,
  }: ILarkTextMessage): Promise<{ messageId: string }> {
    if (uuid !== undefined && uuid.length > UUID_MAX_LENGTH) {
      throw new LarkError(`A uuid has at most ${UUID_MAX_LENGTH} characters`, false);
    }
    const { value } = await this.findToken();
    const answer = await this.post(
      `${MESSAGES_PATH}?receive_id_type=${receiveIdType}`,
      {
        receive_id: receiveId,
        msg_type: 'text',
        content: JSON.stringify({ text }),
        ...(uuid === undefined ? {} : { uuid }),
      },
      messageSchema,
      value,
    );
    if (answer.code !== 0 || !answer.data) {
      if (REJECTED_TOKEN_CODES.has(answer.code)) {
        this.token = null;
      }
      throw this.refusal(answer.code, answer.msg, REJECTED_TOKEN_CODES.has(answer.code));
    }
    return { messageId: answer.data.message_id };
  }

  /** One request for a token at a time: the sends that wait for it share the answer. */
  private async findToken(): Promise<IToken> {
    if (!this.isConfigured) {
      throw new LarkError('Lark is not set up: LARK_APP_ID and LARK_APP_SECRET are missing', false);
    }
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
    const answer = await this.post(
      TOKEN_PATH,
      { app_id: this.appId, app_secret: this.appSecret },
      tokenSchema,
    );
    if (answer.code !== 0 || !answer.tenant_access_token) {
      throw this.refusal(answer.code, answer.msg, false);
    }
    return {
      value: answer.tenant_access_token,
      takenAt,
      expiresAt: takenAt + (answer.expire ?? 0) * 1000,
    };
  }

  private refusal(code: number, message: string, isRejectedToken: boolean): LarkError {
    return new LarkError(
      `Lark ${code}: ${message}`,
      isRejectedToken || RETRYABLE_CODES.has(code),
      code,
    );
  }

  /** The answer of Lark, read whatever the HTTP status: Lark puts its code in the body. */
  private async post<TSchema extends z.ZodType<{ code: number; msg: string }>>(
    path: string,
    body: Record<string, unknown>,
    schema: TSchema,
    token?: string,
  ): Promise<z.output<TSchema>> {
    const controller = new AbortController();
    // Bounds the whole exchange, reading the answer included.
    const timer = setTimeout(() => {
      controller.abort();
    }, LARK_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      return await this.read(response, schema);
    } catch (error) {
      if (error instanceof LarkError) {
        throw error;
      }
      // Whether Lark got the request is unknown; a `uuid` makes another try safe.
      const reason = controller.signal.aborted
        ? `Lark did not answer within ${LARK_TIMEOUT_MS} ms`
        : reasonOf(error);
      throw new LarkError(reason, true);
    } finally {
      clearTimeout(timer);
    }
  }

  private async read<TSchema extends z.ZodType<{ code: number; msg: string }>>(
    response: Response,
    schema: TSchema,
  ): Promise<z.output<TSchema>> {
    const text = await response.text();
    let parsed: ReturnType<TSchema['safeParse']> | null = null;
    try {
      parsed = schema.safeParse(JSON.parse(text)) as ReturnType<TSchema['safeParse']>;
    } catch {
      // A proxy in front of Lark may answer with a page: the status says enough.
    }
    if (!parsed?.success) {
      throw new LarkError(
        `Lark answered ${response.status} with nothing to read`,
        isRetryableStatus(response.status),
      );
    }
    const answer = parsed.data as z.output<TSchema>;
    if (answer.code !== 0 && isRetryableStatus(response.status)) {
      throw new LarkError(`Lark ${answer.code}: ${answer.msg}`, true, answer.code);
    }
    return answer;
  }
}
