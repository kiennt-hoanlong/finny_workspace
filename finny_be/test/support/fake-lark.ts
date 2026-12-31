import { ELarkFailure, LarkError, TLarkFailure } from '../../src/lark/lark-error';
import {
  ILarkAccount,
  ILarkAuthorizeRequest,
  ILarkCardMessage,
  ILarkCodeExchange,
  ILarkSignedInUser,
  ILarkTextMessage,
} from '../../src/lark/lark.service';

/** A message Lark has: one for each key, however often it was sent. */
export interface IFakeLarkMessage {
  id: string;
  /** `union_id:on_1001`, `email:qc@mindra.vn`. */
  to: string;
  uuid: string | null;
  title: string | null;
  tag: string | null;
  tagColor: string | null;
  body: string;
  hasButton: boolean;
}

interface ICard {
  header?: {
    title?: { content?: string };
    text_tag_list?: { text: { content: string }; color: string }[];
  };
  elements?: { tag: string; text?: { content?: string } }[];
}

export const larkError = (kind: TLarkFailure, code: number | null = null): LarkError =>
  new LarkError(`Fake Lark: ${kind}${code === null ? '' : ` ${code}`}`, kind, code);

/**
 * Stands in for `LarkService` in the e2e suite: nothing leaves the process. A test says who has a
 * Lark account, and how the next sends end; by default Lark takes every message to an account it
 * knows and refuses any other receiver as the real one does (230001).
 */
export class FakeLark {
  isConfigured = true;

  readonly appId = 'cli_e2e';

  tenantKey = 'tenant-e2e';

  /** Every message Lark took, oldest first. */
  readonly messages: IFakeLarkMessage[] = [];

  /** Every call of a send, also the ones that failed or repeated a key. */
  sendCalls = 0;

  /** Accounts signed out of their phones. */
  readonly loggedOut: string[] = [];

  /** While set, every send ends this way. */
  failure: LarkError | null = null;

  /** While set, every look-up by email ends this way. */
  lookupFailure: LarkError | null = null;

  logoutFailure: LarkError | null = null;

  private readonly accountsByEmail = new Map<string, ILarkAccount>();

  private readonly usersByCode = new Map<string, ILarkSignedInUser>();

  private readonly failuresByReceiver = new Map<string, LarkError>();

  private scripted: (LarkError | null)[] = [];

  /** Someone of the organisation the app can see. */
  addAccount(email: string, account: Partial<ILarkAccount> = {}): ILarkAccount {
    const serial = this.accountsByEmail.size + 1;
    const full: ILarkAccount = {
      openId: `ou_${serial}`,
      unionId: `on_${serial}`,
      name: `Lark ${serial}`,
      email,
      ...account,
    };
    this.accountsByEmail.set(email.toLowerCase(), full);
    return full;
  }

  /** How the next sends end, one after the other: `null` for a send Lark takes. */
  failNext(...outcomes: (LarkError | null)[]): void {
    this.scripted.push(...outcomes);
  }

  /** Every send to this receiver (a union id or an email) fails this way. */
  refuse(receiveId: string, error: LarkError): void {
    this.failuresByReceiver.set(receiveId, error);
  }

  /** What Lark answers for a one-time code. */
  addCode(code: string, user: Partial<ILarkSignedInUser> & { openId: string }): void {
    this.usersByCode.set(code, {
      unionId: user.openId.replace('ou_', 'on_'),
      tenantKey: this.tenantKey,
      name: 'Lark user',
      email: null,
      ...user,
    });
  }

  reset(): void {
    this.isConfigured = true;
    this.messages.length = 0;
    this.sendCalls = 0;
    this.loggedOut.length = 0;
    this.failure = null;
    this.lookupFailure = null;
    this.logoutFailure = null;
    this.accountsByEmail.clear();
    this.usersByCode.clear();
    this.failuresByReceiver.clear();
    this.scripted = [];
  }

  sendText({ text, ...target }: ILarkTextMessage): Promise<{ messageId: string }> {
    return this.send(target, {
      title: null,
      tag: null,
      tagColor: null,
      body: text,
      hasButton: false,
    });
  }

  sendCard({ card, ...target }: ILarkCardMessage): Promise<{ messageId: string }> {
    const { header, elements = [] } = card as ICard;
    return this.send(target, {
      title: header?.title?.content ?? null,
      tag: header?.text_tag_list?.[0]?.text.content ?? null,
      tagColor: header?.text_tag_list?.[0]?.color ?? null,
      body: elements.find(({ tag }) => tag === 'div')?.text?.content ?? '',
      hasButton: elements.some(({ tag }) => tag === 'action'),
    });
  }

  findAccountByEmail(email: string): Promise<ILarkAccount | null> {
    if (this.lookupFailure) {
      return Promise.reject(this.lookupFailure);
    }
    return Promise.resolve(this.accountsByEmail.get(email.toLowerCase()) ?? null);
  }

  findTenantKey(): Promise<string> {
    return Promise.resolve(this.tenantKey);
  }

  composeAuthorizeUrl({ redirectUri, state, codeChallenge }: ILarkAuthorizeRequest): string {
    const query = new URLSearchParams({
      redirect_uri: redirectUri,
      state,
      code_challenge: codeChallenge,
    });
    return `https://accounts.lark.test/authorize?${query.toString()}`;
  }

  exchangeCode({ code }: ILarkCodeExchange): Promise<ILarkSignedInUser> {
    const user = this.usersByCode.get(code);
    // A code works once.
    this.usersByCode.delete(code);
    return user ? Promise.resolve(user) : Promise.reject(larkError(ELarkFailure.Refused, 20003));
  }

  logoutPhones(openId: string): Promise<void> {
    if (this.logoutFailure) {
      return Promise.reject(this.logoutFailure);
    }
    this.loggedOut.push(openId);
    return Promise.resolve();
  }

  private send(
    { receiveIdType, receiveId, uuid }: { receiveIdType: string; receiveId: string; uuid?: string },
    content: Omit<IFakeLarkMessage, 'id' | 'to' | 'uuid'>,
  ): Promise<{ messageId: string }> {
    this.sendCalls += 1;
    if (!this.isConfigured) {
      return Promise.reject(larkError(ELarkFailure.NotConfigured));
    }
    const failure =
      this.scripted.length > 0
        ? this.scripted.shift()
        : (this.failure ?? this.failuresByReceiver.get(receiveId) ?? null);
    if (failure) {
      return Promise.reject(failure);
    }
    const isKnown =
      receiveIdType === 'email'
        ? this.accountsByEmail.has(receiveId.toLowerCase())
        : [...this.accountsByEmail.values()].some(
            ({ openId, unionId }) => openId === receiveId || unionId === receiveId,
          );
    if (!isKnown) {
      return Promise.reject(larkError(ELarkFailure.Refused, 230001));
    }
    // The same key within the hour: Lark answers as the first time and posts nothing.
    const posted =
      uuid === undefined ? undefined : this.messages.find((message) => message.uuid === uuid);
    if (posted) {
      return Promise.resolve({ messageId: posted.id });
    }
    const message: IFakeLarkMessage = {
      id: `om_${this.messages.length + 1}`,
      to: `${receiveIdType}:${receiveId}`,
      uuid: uuid ?? null,
      ...content,
    };
    this.messages.push(message);
    return Promise.resolve({ messageId: message.id });
  }
}
