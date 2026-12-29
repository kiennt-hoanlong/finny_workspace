import { EApiErrorCode, EAuditAction } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IRecordRemoval, ISharedRecord, StaleRecordService } from './stale-record.service';

type TClient = Prisma.TransactionClient;

/** What tells a record from the others of its kind, as the frontend names it: two parts at most. */
export type TRecordNames = readonly [string, string?];

/** The record a write is about, as the transaction of that write reads it. */
export interface IVersionedRecord extends ISharedRecord {
  names: TRecordNames;
  /** `null`: nothing is saved, as what a company sets for a partner once it is emptied. */
  updatedAt: Date | null;
}

/** `repeat`: the caller has done it already, so nothing is written and the answer is the success. */
export type TWriteVerdict = 'write' | 'repeat';

/** An action that moves the status of a record: "Ngừng dùng", "Dùng lại", "Đóng", "Mở lại". */
export interface IStatusMove {
  /** The field that holds it: `status` when left out. */
  field?: string;
  current: string | boolean;
  from: string | boolean;
  to: string | boolean;
  /** Someone else did the same first (MSG-CHUNG-04, FIN-01 mục 6 dòng 12). */
  alreadyDone: () => AppException;
}

/** How the refusal of a write on a record that is gone is made. */
export interface IMissingRecord {
  isDelete: boolean;
  namesOf: (removal: IRecordRemoval) => TRecordNames | Promise<TRecordNames>;
  /** The record it hangs under, whose delete takes it along with no line of its own. */
  goneWith?: ISharedRecord;
}

const refusal = (
  code: EApiErrorCode,
  { objectType, part = objectType }: Pick<ISharedRecord, 'objectType' | 'part'>,
  [name, detail = '']: TRecordNames,
  change: readonly string[],
): AppException =>
  new AppException(HttpStatus.CONFLICT, code, 'The record changed since it was read', {
    mentions: [part, name, detail, ...change],
  });

/** Whether the record was saved, or emptied, since the page read it; `null`: it read none. */
const isStale = (updatedAt: Date | null, expectedUpdatedAt: string | null): boolean =>
  (updatedAt?.getTime() ?? null) !== (expectedUpdatedAt && Date.parse(expectedUpdatedAt));

/**
 * "Hai người sửa cùng lúc" (FIN-01 mục 6 dòng 7) and "Bấm một nút hai lần" (dòng 12) for the
 * catalogues of FIN-02 and the partners of FIN-03. Asked in the transaction that writes, before
 * anything is written.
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
    expectedUpdatedAt: string | null,
    context: IAuditContext,
    isSameAsSent: boolean,
  ): Promise<TWriteVerdict> {
    if (!isStale(record.updatedAt, expectedUpdatedAt)) {
      return 'write';
    }
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      record,
      record.updatedAt ?? new Date(),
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
    expectedUpdatedAt: string | null,
    context: IAuditContext,
    { field = 'status', current, from, to, alreadyDone }: IStatusMove,
  ): Promise<TWriteVerdict> {
    if (current !== to) {
      return this.assertFresh(tx, record, expectedUpdatedAt, context, false);
    }
    const lastMove: ISharedRecord = {
      ...record,
      alsoSavedBy: [],
      actions: [EAuditAction.Update],
      match: {
        AND: [
          { before: { path: [field], equals: from } },
          { after: { path: [field], equals: to } },
        ],
      },
    };
    const { isOwn } = await this.staleRecords.describeChange(
      tx,
      lastMove,
      record.updatedAt ?? new Date(),
      context,
    );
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
