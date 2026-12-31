import { ENoticeGroup } from '@finny/shared';
import { INoticeContent } from '../notice-content';
import { TDelivery, TDeliveryFailure } from '../queue/notice-send.rules';

/** The services a notice can go through. Which kind goes where is in `notice-routing.ts`. */
export const ENoticeChannel = {
  Email: 'email',
  Lark: 'lark',
} as const;

export type TNoticeChannel = (typeof ENoticeChannel)[keyof typeof ENoticeChannel];

export interface IOutgoingNotice {
  /** Who it is for. The channel finds where this person receives its messages. */
  recipientUserId: string | null;
  /** An address the notice names for itself, in place of the recipient's current one. */
  fixedAddress: string | null;
  content: INoticeContent;
  /** The same key on two sends means one message, where the service supports it. */
  idempotencyKey?: string;
}

/**
 * How a send ended. `retryable`: another try may pass. `permanent`: the same send would fail the
 * same way, so nothing sends it again.
 */
export type TSendResult =
  | { outcome: 'accepted'; providerMessageId: string | null }
  | { outcome: 'retryable'; reason: string }
  | { outcome: 'permanent'; reason: string };

export const NO_RECIPIENT_REASON = 'The notice has no recipient';

/** A refused connection comes without a message, only with a code. */
export const messageOf = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const { code } = error as { code?: unknown };
  return error.message || (typeof code === 'string' ? code : error.name);
};

/**
 * One way to reach a person (email, Lark, ...). An implementation finds the address of the
 * recipient on its own service and turns that service's failures into a `TSendResult`: it never
 * throws, so the caller depends on no service in particular.
 */
export abstract class NoticeChannel {
  abstract readonly name: TNoticeChannel;

  abstract send(notice: IOutgoingNotice): Promise<TSendResult>;
}

/** A notice of the queue, as a channel needs it to send. */
export interface IQueuedNotice {
  id: string;
  recipientUserId: string;
  group: ENoticeGroup;
  title: string;
  body: string;
  /** There is something to open: the message carries a way back into Finny. */
  hasRecord: boolean;
  /** Where the notice says it must go, in place of wherever its recipient is found. */
  fixedAccount: string | null;
}

/** Where a notice goes on the service, in the service's own terms: the queue only compares it. */
export type TLocated = { outcome: 'located'; address: string } | TDeliveryFailure;

/**
 * A way to reach a person that takes notices from the queue (`queue/`): the queue decides when a
 * notice is sent, sent again or given up, and asks the channel two things. Where the recipient
 * is: asked first, so that a notice sent again to the same place carries the same key and the
 * service posts it once. And to send it there. Neither throws.
 */
export abstract class QueuedNoticeChannel {
  abstract readonly name: TNoticeChannel;

  /** Whether the service is set up at all; when not, nothing is tried. */
  abstract readonly isReady: boolean;

  abstract locate(notice: IQueuedNotice): Promise<TLocated>;

  abstract deliver(notice: IQueuedNotice, address: string, sendKey: string): Promise<TDelivery>;
}
