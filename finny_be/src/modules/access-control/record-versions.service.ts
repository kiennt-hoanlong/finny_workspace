import { EApiErrorCode, EAuditAction } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  IRecordRemoval,
  ISharedRecord,
  StaleRecordService,
  TLoggedValues,
} from './stale-record.service';

type TClient = Prisma.TransactionClient;

/** What tells a record from the others of its kind, as the frontend names it: two parts at most. */
export type TRecordNames = readonly [string, string?];

/** The record a write is about, as the transaction of that write reads it. */
export interface IVersionedRecord extends ISharedRecord {
  names: TRecordNames;
  updatedAt: Date;
}

/** `repeat`: the caller has done it already, so nothing is written and the answer is the success. */
export type TWriteVerdict = 'write' | 'repeat';

/** An action found done already. */
export interface IDoneAction {
  /** What tells the lines of that very action; every change of the record when left out. */
  match?: Prisma.AuditLogWhereInput;
  /** Someone else did the same first (MSG-CHUNG-04, FIN-01 mục 6 dòng 12). */
  alreadyDone: () => AppException;
  /**
   * For a record that may come to look so by another way: `isIt` tells whether the last line found
   * logged that very action, `otherwise` answers when it did not.
   */
  unless?: { isIt: (after: TLoggedValues) => boolean; otherwise: () => Promise<'repeat'> };
}

/** An action that moves the status of a record: "Ngừng dùng", "Dùng lại", "Đóng", "Mở lại". */
export interface IStatusMove {
  current: string;
  from: string;
  to: string;
  alreadyDone: () => AppException;
}

/** The lines "Sửa" that moved the status of a record that way. */
export const matchStatusMove = (from: string, to: string): Prisma.AuditLogWhereInput => ({
  AND: [
    { before: { path: ['status'], equals: from } },
    { after: { path: ['status'], equals: to } },
  ],
});

/** How the refusal of a write on a record that is gone is made. */
export interface IMissingRecord {
  isDelete: boolean;
  namesOf: (removal: IRecordRemoval) => TRecordNames | Promise<TRecordNames>;
  /** The record it hangs under, whose delete takes it along with no line of its own. */
  goneWith?: ISharedRecord;
}

const refusal = (
  code: EApiErrorCode,
  { objectType }: Pick<ISharedRecord, 'objectType'>,
  [name, detail = '']: TRecordNames,
  change: readonly string[],
): AppException =>
  new AppException(HttpStatus.CONFLICT, code, 'The record changed since it was read', {
    mentions: [objectType, name, detail, ...change],
  });

/**
 * "Hai người sửa cùng lúc" (FIN-01 mục 6 dòng 7) and "Bấm một nút hai lần" (dòng 12) for the
 * records of FIN-01 and the catalogues of FIN-02. Asked in the transaction that writes, before anything is written.
 */
@Injectable()
export class RecordVersionsService {
  constructor(private readonly staleRecords: StaleRecordService) {}

  /**
   * An edit made on the reading `expectedUpdatedAt`. `isSameAsSent`: the record already holds what
   * the edit sends; when the caller saved it last, the edit is that save sent again.
   */
  async assertFresh(
    tx: TClient,
    record: IVersionedRecord,
    expectedUpdatedAt: string,
    context: IAuditContext,
    isSameAsSent: boolean,
  ): Promise<TWriteVerdict> {
    if (record.updatedAt.getTime() === Date.parse(expectedUpdatedAt)) {
      return 'write';
    }
    return this.settleStale(tx, record, context, isSameAsSent);
  }

  /** An edit known to come from an old reading: the refusal, or `repeat`. */
  async settleStale(
    tx: TClient,
    record: IVersionedRecord,
    context: IAuditContext,
    isSameAsSent: boolean,
  ): Promise<'repeat'> {
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      record,
      record.updatedAt,
      context,
    );
    if (isOwn && isSameAsSent) {
      return 'repeat';
    }
    const { RecordChanged, RecordChangedByYou } = EApiErrorCode;
    throw refusal(isOwn ? RecordChangedByYou : RecordChanged, record, record.names, mentions);
  }

  /** A status move made on that reading: one already done is a repeat for whoever did it. */
  async assertMove(
    tx: TClient,
    record: IVersionedRecord,
    expectedUpdatedAt: string,
    context: IAuditContext,
    { current, from, to, alreadyDone }: IStatusMove,
  ): Promise<TWriteVerdict> {
    if (current !== to) {
      return this.assertFresh(tx, record, expectedUpdatedAt, context, false);
    }
    return this.settleDone(tx, { ...record, actions: [EAuditAction.Update] }, context, {
      match: matchStatusMove(from, to),
      alreadyDone,
    });
  }

  /** An action the record shows as done: `repeat` for whoever did it, refused for anyone else. */
  async settleDone(
    tx: TClient,
    record: ISharedRecord & Pick<IVersionedRecord, 'updatedAt'>,
    context: IAuditContext,
    { match, alreadyDone, unless }: IDoneAction,
  ): Promise<'repeat'> {
    const { isOwn, after } = await this.staleRecords.describeChange(
      tx,
      { ...record, ...(match && { match }) },
      record.updatedAt,
      context,
    );
    if (unless && !(after && unless.isIt(after))) {
      return unless.otherwise();
    }
    if (isOwn) {
      return 'repeat';
    }
    throw alreadyDone();
  }

  /**
   * A record that is not there: refused with who deleted it (MSG-CHUNG-10), but a delete sent
   * again by whoever deleted it is a repeat. `null` when the log never saw it: it is not found.
   */
  async settleMissing(
    tx: TClient,
    record: ISharedRecord,
    context: IAuditContext,
    { isDelete, namesOf, goneWith }: IMissingRecord,
  ): Promise<'repeat' | null> {
    const removal =
      (await this.staleRecords.describeRemoval(tx, record, context)) ??
      (goneWith ? await this.staleRecords.describeRemoval(tx, goneWith, context) : null);
    if (removal === null) {
      return null;
    }
    if (isDelete && removal.isOwn) {
      return 'repeat';
    }
    throw refusal(EApiErrorCode.RecordRemoved, record, await namesOf(removal), removal.mentions);
  }
}

/** A logged value as text, for the names of a record that is gone. */
export const readLoggedText = ({ values }: IRecordRemoval, field: string): string => {
  const value = values[field];
  return typeof value === 'string' ? value : '';
};
