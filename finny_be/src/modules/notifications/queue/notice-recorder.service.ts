import { randomUUID } from 'node:crypto';
import {
  ECompanyRole,
  ENoticeGroup,
  NOTICE_EVENT_KEY_MAX_LENGTH,
  NOTICE_TITLE_MAX_LENGTH,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { EmployeeStatus, Prisma, UserStatus } from '@prisma/client';
import { ENoticeChannel } from '../channels/notice-channel';
import { composeStoredMail } from '../notification-templates';
import { LarkSendStateService } from './lark-send-state.service';
import { NoticeSettings } from './notice-settings';
import { NoticeStoreService } from './notice-store.service';

/** The record a notice is about: the button of the message opens it. */
export interface INoticeRecord {
  /** Names the kind of record; a module registers how each of its types is opened. */
  type: string;
  id: string;
  /** As the list shows it: "Đối tác DT00200". */
  label: string;
}

/** What a module says of the event behind a notice (FIN-04 UC-01, "Thông tin lưu"). */
export interface INoticeEvent {
  /**
   * The same key for every notice of one event: the same event recorded twice for one person,
   * company and group makes one notice. An event that repeats on a schedule puts the day in its
   * key. Left out, each call is an event of its own.
   */
  key?: string;
  /** Left out or `null`: the notice belongs to no company. */
  companyId?: string | null;
  /** The role the notice is sent to; left out for a notice to a named person. */
  sentByRole?: ECompanyRole | null;
  record?: INoticeRecord | null;
  /** The Lark account the notice must reach, in place of the recipient's linked one. */
  larkAccount?: string | null;
  /** The failed notice this one tells an administrator about. */
  sourceNoticeId?: string | null;
}

export interface INewRecordedNotice {
  kind: string;
  group: ENoticeGroup;
  recipientUserId: string;
  payload: unknown;
  event?: INoticeEvent;
}

const cut = (value: string, length: number): string => Array.from(value).slice(0, length).join('');

/**
 * Writes a notice of the queue, in the transaction of the change it reports (FIN-04 UC-01, steps
 * 1 and 2). Its title and text are composed here, once: nothing rewrites them later.
 */
@Injectable()
export class NoticeRecorderService {
  constructor(
    private readonly store: NoticeStoreService,
    private readonly state: LarkSendStateService,
    private readonly settings: NoticeSettings,
  ) {}

  /**
   * Answers the id of the notice, or `null` when none was written: the event already has this
   * notice, or the recipient is no longer active and the group is not Control ("Người nhận không
   * còn hoạt động").
   */
  async record(
    tx: Prisma.TransactionClient,
    { kind, group, recipientUserId, payload, event = {} }: INewRecordedNotice,
    now: Date = new Date(),
  ): Promise<string | null> {
    const recipient = await tx.user.findUnique({
      where: { id: recipientUserId },
      select: { name: true, status: true, employees: { select: { status: true } } },
    });
    if (!recipient) {
      return null;
    }
    const hasResigned =
      recipient.employees.length > 0 &&
      recipient.employees.every(({ status }) => status === EmployeeStatus.RESIGNED);
    const isActive = recipient.status === UserStatus.ACTIVE && !hasResigned;
    if (!isActive && group !== ENoticeGroup.Control) {
      return null;
    }
    const content = composeStoredMail(kind, payload);
    const { pauseReason } = await this.state.read(tx);
    return this.store.create(tx, {
      kind,
      channel: ENoticeChannel.Lark,
      group,
      recipientUserId,
      recipientName: recipient.name,
      sentByRole: event.sentByRole ?? null,
      companyId: event.companyId ?? null,
      eventKey: cut(event.key ?? `N-${randomUUID()}`, NOTICE_EVENT_KEY_MAX_LENGTH),
      title: cut(content.subject, NOTICE_TITLE_MAX_LENGTH),
      body: content.text,
      recordType: event.record?.type ?? null,
      recordId: event.record?.id ?? null,
      recordLabel: event.record?.label ?? null,
      larkAccount: event.larkAccount ?? null,
      sourceNoticeId: event.sourceNoticeId ?? null,
      pauseReason,
      now,
      waitingMs: this.settings.waitingMs,
    });
  }

  /**
   * The same notice for someone who stands in for its recipient ("Người nhận thay"): the title,
   * text and record as they were written. `null` when that person already has it.
   */
  async recordCopy(
    tx: Prisma.TransactionClient,
    source: Prisma.NoticeGetPayload<true>,
    recipientUserId: string,
    now: Date,
  ): Promise<string | null> {
    const recipient = await tx.user.findUnique({
      where: { id: recipientUserId },
      select: { name: true },
    });
    if (!recipient) {
      return null;
    }
    const { pauseReason } = await this.state.read(tx);
    return this.store.create(tx, {
      kind: source.kind,
      channel: source.channel,
      group: source.group as ENoticeGroup,
      recipientUserId,
      recipientName: recipient.name,
      sentByRole: source.sentByRole,
      companyId: source.companyId,
      eventKey: source.eventKey,
      title: source.title,
      body: source.body,
      recordType: source.recordType,
      recordId: source.recordId,
      recordLabel: source.recordLabel,
      larkAccount: null,
      sourceNoticeId: source.sourceNoticeId,
      pauseReason,
      now,
      waitingMs: this.settings.waitingMs,
    });
  }
}
