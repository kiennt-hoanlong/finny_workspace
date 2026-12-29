import { EApiErrorCode, EAuditAction, EAuditObjectType } from '@finny/shared';
import { HttpException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PermissionsService } from '../access-control/permissions.service';
import {
  IRecordChange,
  ISharedRecord,
  StaleRecordService,
} from '../access-control/stale-record.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { partnerMergedError } from './partner-errors';

type TClient = Prisma.TransactionClient;

/**
 * When a partner was saved last, and by whom. Read from its row, not from the log: an alias removed
 * or a merge confirmed saves the partner too, under a line of its own.
 */
export const PARTNER_VERSION_SELECT = {
  updatedAt: true,
  updatedBy: { select: { id: true, name: true } },
} as const satisfies Prisma.PartnerSelect;

type TPartnerVersion = Prisma.PartnerGetPayload<{ select: typeof PARTNER_VERSION_SELECT }>;

/** What a company set for a partner; `row` is `null` once every field of it was emptied. */
export interface ISettingVersion {
  partnerId: string;
  companyId: string;
  row: { id: string; updatedAt: Date } | null;
}

/** A record the page still shows, which is no longer found. */
export interface IMissingRecord {
  /** The caller deleted it: the same deletion sent again finds it done (mục 6). */
  isOwn: boolean;
  /** MSG-CHUNG-10, or a 404 for a record that was never there. */
  error: HttpException;
}

/**
 * Whether the record is no longer as the page read it, by the `updatedAt` the page sent back.
 * `undefined`: the page sent none, so nothing is checked. `null`: the page read no record, as a
 * company that had saved no setting.
 */
const isStale = (updatedAt: Date | null, expected: string | null | undefined): boolean => {
  if (expected === undefined) {
    return false;
  }
  const expectedTime = expected === null ? null : Date.parse(expected);
  return (updatedAt?.getTime() ?? null) !== expectedTime;
};

/** MSG-CHUNG-02, and MSG-CHUNG-03 when the caller made the change. */
const changedSinceReadError = ({ isOwn, mentions }: IRecordChange): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    isOwn ? EApiErrorCode.ChangedSinceReadByYou : EApiErrorCode.ChangedSinceRead,
    'The record was saved after the page read it',
    { mentions },
  );

const doneBySomeoneElseError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.DoneBySomeoneElse,
    'Someone else did this first',
  );

const removedError = (code: EApiErrorCode, mentions: string[]): AppException =>
  new AppException(HttpStatus.CONFLICT, code, 'The record was deleted after the page read it', {
    mentions,
  });

const accountRecord = (objectId: string): ISharedRecord => ({
  objectType: EAuditObjectType.PartnerBankAccount,
  objectId,
});

/**
 * "Hai người sửa cùng lúc" (FIN-03 mục 6): what happened to a partner, a bank account or a setting
 * since the page read it. Asked inside the serializable transaction that writes, so a save in
 * between makes one of the two fail and run again.
 */
@Injectable()
export class PartnerStaleService {
  constructor(
    private readonly staleRecords: StaleRecordService,
    private readonly permissions: PermissionsService,
  ) {}

  async assertPartnerUnchanged(
    tx: TClient,
    { updatedAt, updatedBy }: TPartnerVersion,
    expected: string | undefined,
    context: IAuditContext,
  ): Promise<void> {
    if (!isStale(updatedAt, expected)) {
      return;
    }
    const isOwn = updatedBy.id === context.actorId;
    throw changedSinceReadError({
      isOwn,
      mentions: isOwn
        ? [updatedAt.toISOString()]
        : await this.describeEditor(tx, updatedBy, updatedAt, context),
    });
  }

  /**
   * For "Ngừng dùng" and "Dùng lại" of a partner that already is: the caller's own press sent again
   * finds it done, one someone else got ahead of is told (MSG-CHUNG-04).
   */
  assertStatusNotSetByOthers(
    { updatedAt, updatedBy }: TPartnerVersion,
    expected: string | undefined,
    { actorId }: IAuditContext,
  ): void {
    if (isStale(updatedAt, expected) && updatedBy.id !== actorId) {
      throw doneBySomeoneElseError();
    }
  }

  async assertAccountUnchanged(
    tx: TClient,
    { id, updatedAt }: { id: string; updatedAt: Date },
    expected: string | undefined,
    context: IAuditContext,
  ): Promise<void> {
    if (!isStale(updatedAt, expected)) {
      return;
    }
    throw changedSinceReadError(
      await this.staleRecords.describeChange(tx, accountRecord(id), updatedAt, context),
    );
  }

  /** The same for "Ngừng dùng", "Dùng lại" and "Đặt làm mặc định" of an account. */
  async assertAccountNotSetByOthers(
    tx: TClient,
    { id, updatedAt }: { id: string; updatedAt: Date },
    expected: string | undefined,
    context: IAuditContext,
  ): Promise<void> {
    if (!isStale(updatedAt, expected)) {
      return;
    }
    const { isOwn } = await this.staleRecords.describeChange(
      tx,
      accountRecord(id),
      updatedAt,
      context,
    );
    if (!isOwn) {
      throw doneBySomeoneElseError();
    }
  }

  /** Who changed it is named with their role at the company of the setting. */
  async assertSettingUnchanged(
    tx: TClient,
    { partnerId, companyId, row }: ISettingVersion,
    expected: string | null | undefined,
    context: IAuditContext,
  ): Promise<void> {
    if (!isStale(row?.updatedAt ?? null, expected)) {
      return;
    }
    const objectType = EAuditObjectType.PartnerCompanySetting;
    // A setting emptied is a row deleted: only its values tell whose it was.
    const record: ISharedRecord = row
      ? { objectType, objectId: row.id, companyId }
      : {
          objectType,
          companyId,
          actions: [EAuditAction.Delete],
          match: { before: { path: ['partnerId'], equals: partnerId } },
        };
    throw changedSinceReadError(
      await this.staleRecords.describeChange(tx, record, row?.updatedAt ?? new Date(), {
        ...context,
        companyId,
      }),
    );
  }

  async describeMissingPartner(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<IMissingRecord> {
    const partner = await tx.partner.findUnique({
      where: { id },
      select: { code: true, deletedAt: true, updatedBy: PARTNER_VERSION_SELECT.updatedBy },
    });
    if (!partner?.deletedAt) {
      return { isOwn: false, error: new NotFoundException('Partner not found') };
    }
    // Nothing saves the row of a partner after its deletion.
    const { code, deletedAt, updatedBy } = partner;
    return {
      isOwn: updatedBy.id === context.actorId,
      error: removedError(EApiErrorCode.PartnerRemoved, [
        code,
        ...(await this.describeEditor(tx, updatedBy, deletedAt, context)),
      ]),
    };
  }

  /** For a partner merged into another one, which takes no change: names the one kept. */
  async mergedPartnerError(tx: TClient, id: string): Promise<AppException> {
    return partnerMergedError(
      await tx.partner.findUniqueOrThrow({
        where: { id },
        select: { code: true, mergedInto: { select: { code: true } } },
      }),
    );
  }

  /** The log alone remembers a bank account deleted. */
  async describeMissingAccount(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<IMissingRecord> {
    const removal = await this.staleRecords.describeRemoval(tx, accountRecord(id), context);
    if (!removal) {
      return { isOwn: false, error: new NotFoundException('Bank account not found') };
    }
    return {
      isOwn: removal.isOwn,
      error: removedError(EApiErrorCode.PartnerBankAccountRemoved, removal.mentions),
    };
  }

  /** Who, the role they alone hold at the working company, when. */
  private describeEditor(
    tx: TClient,
    { id, name }: { id: string; name: string },
    at: Date,
    { companyId }: IAuditContext,
  ): Promise<string[]> {
    return describeChangeActor(
      { occurredAt: at, actorId: id, actorName: name, before: null },
      at,
      (actorId) =>
        companyId ? this.permissions.findRolesAt(tx, actorId, companyId) : Promise.resolve([]),
    );
  }
}
