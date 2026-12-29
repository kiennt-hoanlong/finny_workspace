import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { TEnv } from '../config/env.schema';
import { LarkClient, larkAnswerSchema } from './lark-client';
import { ELarkFailure, LarkError } from './lark-error';

/** How a message names who it is for (the `receive_id_type` of the Lark API). */
export const ELarkReceiveIdType = {
  Email: 'email',
  OpenId: 'open_id',
  UnionId: 'union_id',
} as const;

export type TLarkReceiveIdType = (typeof ELarkReceiveIdType)[keyof typeof ELarkReceiveIdType];

interface ILarkMessageTarget {
  receiveIdType: TLarkReceiveIdType;
  receiveId: string;
  /**
   * The same value on two sends means one message: within an hour Lark answers the second send
   * as the first instead of posting again. At most 50 characters.
   */
  uuid?: string;
}

export interface ILarkTextMessage extends ILarkMessageTarget {
  text: string;
}

export interface ILarkCardMessage extends ILarkMessageTarget {
  /** As `composeNoticeCard` makes it. */
  card: Record<string, unknown>;
}

/** A person of the Lark organisation, as Lark names them to the Finny app. */
export interface ILarkAccount {
  openId: string;
  /** The id every app of the same developer shares. */
  unionId: string;
  /** `null` when the app may not read the profile. */
  name: string | null;
  email: string | null;
}

/** The person who signed in to Lark, or has Finny open inside it. */
export interface ILarkSignedInUser extends ILarkAccount {
  /** The organisation the account belongs to. */
  tenantKey: string;
}

export interface ILarkAuthorizeRequest {
  redirectUri: string;
  /** Comes back unchanged with the answer: ties it to the request that started it. */
  state: string;
  /** PKCE, method S256. */
  codeChallenge: string;
}

export interface ILarkCodeExchange {
  code: string;
  /** Both only for a code of the sign-in page; a code Lark gave a page it has open needs none. */
  redirectUri?: string;
  codeVerifier?: string;
}

const UUID_MAX_LENGTH = 50;

const MESSAGES_PATH = '/open-apis/im/v1/messages';
const USER_IDS_PATH = '/open-apis/contact/v3/users/batch_get_id';
const USERS_PATH = '/open-apis/contact/v3/users';
const TENANT_PATH = '/open-apis/tenant/v2/tenant/query';
const AUTHORIZE_PATH = '/open-apis/authen/v1/authorize';
const OAUTH_TOKEN_PATH = '/open-apis/authen/v2/oauth/token';
const USER_INFO_PATH = '/open-apis/authen/v1/user_info';
const LOGOUT_PATH = '/open-apis/passport/v1/sessions/logout';

/** What the sign-in page asks the person to share: who they are, and their email. */
const SIGN_IN_SCOPE = 'contact:user.base:readonly contact:user.email:readonly';

// The values of `terminal_type` and `logout_type` of the Lark API: Android and iOS, by user id.
const PHONE_TERMINALS = [3, 4];
const LOGOUT_BY_USER_ID = 1;
// `logout_reason`: the administrator of the app ends the sessions.
const LOGOUT_REASON = 34;

const messageSchema = larkAnswerSchema.extend({
  data: z.object({ message_id: z.string() }).optional(),
});
const userIdsSchema = larkAnswerSchema.extend({
  data: z
    .object({ user_list: z.array(z.object({ user_id: z.string().optional() })).default([]) })
    .optional(),
});
const profileSchema = larkAnswerSchema.extend({
  data: z
    .object({
      user: z
        .object({
          name: z.string().optional(),
          email: z.string().optional(),
          enterprise_email: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});
const tenantSchema = larkAnswerSchema.extend({
  data: z.object({ tenant: z.object({ tenant_key: z.string() }).optional() }).optional(),
});
// The OAuth endpoint answers in the shape of the standard, without `msg`.
const oauthTokenSchema = z
  .object({
    code: z.number().default(0),
    msg: z.string().optional(),
    error: z.string().optional(),
    error_description: z.string().optional(),
    access_token: z.string().optional(),
  })
  .transform(({ msg, error, error_description: description, ...rest }) => ({
    ...rest,
    msg: msg ?? description ?? error ?? '',
  }));
const userInfoSchema = larkAnswerSchema.extend({
  data: z
    .object({
      open_id: z.string(),
      union_id: z.string(),
      tenant_key: z.string(),
      name: z.string().optional(),
      email: z.string().optional(),
      enterprise_email: z.string().optional(),
    })
    .optional(),
});

/** Lark gives an empty string for an email the person has not set. */
const emailOf = (source: { email?: string; enterprise_email?: string }): string | null =>
  source.email || source.enterprise_email || null;

/**
 * What Finny asks of the Lark Open Platform as the Finny app: messages to one person, who a
 * person is, the sign-in round trip, and signing a person out of their phones. It knows nothing
 * of Finny's notices or users; every call waits a bounded time and fails with a `LarkError`.
 */
@Injectable()
export class LarkService {
  private readonly accountsUrl: string;

  private tenantKey: string | null = null;

  constructor(
    private readonly client: LarkClient,
    config: ConfigService<TEnv, true>,
  ) {
    this.accountsUrl = config.get('LARK_ACCOUNTS_URL', { infer: true });
  }

  /** Whether the app id and its secret are set: without them nothing can be sent. */
  get isConfigured(): boolean {
    return this.client.isConfigured;
  }

  get appId(): string {
    return this.client.appId;
  }

  /** Asks Lark whether it accepts the app id and its secret; throws a `LarkError` when not. */
  checkConnection(): Promise<void> {
    return this.client.verify();
  }

  /** Posts a text message of the app to one person. Answers the id Lark gave the message. */
  sendText({ text, ...target }: ILarkTextMessage): Promise<{ messageId: string }> {
    return this.send(target, 'text', { text });
  }

  /** Posts a card of the app to one person. Answers the id Lark gave the message. */
  sendCard({ card, ...target }: ILarkCardMessage): Promise<{ messageId: string }> {
    return this.send(target, 'interactive', card);
  }

  /**
   * The account of the organisation with this email, `null` when Lark shows the app none: there
   * is no such account, or it is outside the people the app is available to.
   */
  async findAccountByEmail(email: string): Promise<ILarkAccount | null> {
    const openId = await this.findUserId(email, ELarkReceiveIdType.OpenId);
    if (openId === null) {
      return null;
    }
    const unionId = await this.findUserId(email, ELarkReceiveIdType.UnionId);
    if (unionId === null) {
      return null;
    }
    return { openId, unionId, ...(await this.findProfile(openId)) };
  }

  /** The organisation the Finny app belongs to. Asked once: it never changes for an app. */
  async findTenantKey(): Promise<string> {
    if (this.tenantKey === null) {
      const answer = await this.client.call({
        method: 'GET',
        path: TENANT_PATH,
        schema: tenantSchema,
      });
      const key = answer.data?.tenant?.tenant_key;
      if (!key) {
        throw new LarkError('Lark did not name the organisation of the app', ELarkFailure.Refused);
      }
      this.tenantKey = key;
    }
    return this.tenantKey;
  }

  /** The address of Lark's sign-in page for the Finny app. */
  composeAuthorizeUrl({ redirectUri, state, codeChallenge }: ILarkAuthorizeRequest): string {
    const query = new URLSearchParams({
      client_id: this.client.credentials.client_id,
      redirect_uri: redirectUri,
      scope: SIGN_IN_SCOPE,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    return `${this.accountsUrl}${AUTHORIZE_PATH}?${query.toString()}`;
  }

  /** Who a one-time code of Lark stands for. A code works once. */
  async exchangeCode({
    code,
    redirectUri,
    codeVerifier,
  }: ILarkCodeExchange): Promise<ILarkSignedInUser> {
    const token = await this.client.call({
      method: 'POST',
      path: OAUTH_TOKEN_PATH,
      body: {
        grant_type: 'authorization_code',
        ...this.client.credentials,
        code,
        ...(redirectUri === undefined ? {} : { redirect_uri: redirectUri }),
        ...(codeVerifier === undefined ? {} : { code_verifier: codeVerifier }),
      },
      schema: oauthTokenSchema,
      as: 'nobody',
    });
    if (!token.access_token) {
      throw new LarkError('Lark gave no access token for the code', ELarkFailure.Refused);
    }
    const info = await this.client.call({
      method: 'GET',
      path: USER_INFO_PATH,
      schema: userInfoSchema,
      as: { userToken: token.access_token },
    });
    if (!info.data) {
      throw new LarkError('Lark did not say who signed in', ELarkFailure.Refused);
    }
    return {
      openId: info.data.open_id,
      unionId: info.data.union_id,
      tenantKey: info.data.tenant_key,
      name: info.data.name || null,
      email: emailOf(info.data),
    };
  }

  /** Signs the account out of Lark on every phone; computers and browsers stay signed in. */
  async logoutPhones(openId: string): Promise<void> {
    await this.client.call({
      method: 'POST',
      path: `${LOGOUT_PATH}?user_id_type=${ELarkReceiveIdType.OpenId}`,
      body: {
        logout_type: LOGOUT_BY_USER_ID,
        user_id: openId,
        terminal_type: PHONE_TERMINALS,
        logout_reason: LOGOUT_REASON,
      },
      schema: larkAnswerSchema,
    });
  }

  private async send(
    { receiveIdType, receiveId, uuid }: ILarkMessageTarget,
    type: 'text' | 'interactive',
    content: Record<string, unknown>,
  ): Promise<{ messageId: string }> {
    if (uuid !== undefined && uuid.length > UUID_MAX_LENGTH) {
      throw new LarkError(`A uuid has at most ${UUID_MAX_LENGTH} characters`, ELarkFailure.Refused);
    }
    const answer = await this.client.call({
      method: 'POST',
      path: `${MESSAGES_PATH}?receive_id_type=${receiveIdType}`,
      body: {
        receive_id: receiveId,
        msg_type: type,
        content: JSON.stringify(content),
        ...(uuid === undefined ? {} : { uuid }),
      },
      schema: messageSchema,
    });
    if (!answer.data) {
      // Lark said yes without naming the message: it may be there.
      throw new LarkError('Lark gave no id for the message', ELarkFailure.Silent);
    }
    return { messageId: answer.data.message_id };
  }

  private async findUserId(
    email: string,
    idType: typeof ELarkReceiveIdType.OpenId | typeof ELarkReceiveIdType.UnionId,
  ): Promise<string | null> {
    const answer = await this.client.call({
      method: 'POST',
      path: `${USER_IDS_PATH}?user_id_type=${idType}`,
      body: { emails: [email], include_resigned: false },
      schema: userIdsSchema,
    });
    return answer.data?.user_list[0]?.user_id ?? null;
  }

  /** The name and email are for display only: an app that may not read them still sends. */
  private async findProfile(openId: string): Promise<Pick<ILarkAccount, 'name' | 'email'>> {
    try {
      const answer = await this.client.call({
        method: 'GET',
        path: `${USERS_PATH}/${encodeURIComponent(openId)}?user_id_type=${ELarkReceiveIdType.OpenId}`,
        schema: profileSchema,
      });
      const user = answer.data?.user ?? {};
      return { name: user.name || null, email: emailOf(user) };
    } catch (error) {
      if (error instanceof LarkError && error.kind === ELarkFailure.Permission) {
        return { name: null, email: null };
      }
      throw error;
    }
  }
}
