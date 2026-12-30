import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EPartnerStatus,
  normalizePartnerNameKey,
  TPartnerEditableStatus,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  IVersionedRecord,
  readLoggedText,
  RecordVersionsService,
  TRecordNames,
} from '../access-control/record-versions.service';
import { IRecordRemoval, ISharedRecord } from '../access-control/stale-record.service';
import { valuesOf } from '../audit-log/record-history.rules';
import { TPartnerAttachmentRow } from './partner-attachment.view';
import { getLastDigits, PARTNER_BANK_ACCOUNT_VIEW_SELECT } from './partner-bank-account.view';
import { partnerMergedError } from './partner-errors';

type TClient = Prisma.TransactionClient;

/** What names a partner and tells its version. */
export const PARTNER_VERSION_SELECT = {
  id: true,
  code: true,
  status: true,
  updatedAt: true,
} as const satisfies Prisma.PartnerSelect;

type TPartnerVersion = Prisma.PartnerGetPayload<{ select: typeof PARTNER_VERSION_SELECT }>;

type TAccountVersion = Prisma.PartnerBankAccountGetPayload<{
  select: typeof PARTNER_BANK_ACCOUNT_VIEW_SELECT;
}>;

/** What a company set for a partner; `row` is `null` once every field of it was emptied. */
export interface ISettingVersion {
  partner: { id: string; code: string };
  company: { id: string; name: string };
  row: { id: string; updatedAt: Date } | null;
}

/** A write as the page sends it. */
export interface IPageWrite {
  /**
   * The `updatedAt` the page read, sent back; `null` when it read no setting. `undefined`: the
   * request names none, and nothing is checked.
   */
  expectedUpdatedAt: string | null | undefined;
  context: IAuditContext;
}

/** The flags of an account "Ngừng dùng", "Dùng lại" and "Đặt làm mặc định" move. */
const ACCOUNT_FLAGS = ['isActive', 'isDefault'] as const;

const partnerRecord = (id: string): ISharedRecord => ({
  objectType: EAuditObjectType.Partner,
  objectId: id,
});

const accountRecord = (id: string): ISharedRecord => ({
  objectType: EAuditObjectType.PartnerBankAccount,
  objectId: id,
});

const attachmentRecord = (id: string): ISharedRecord => ({
  objectType: EAuditObjectType.PartnerAttachment,
  objectId: id,
});

/** The lines that took an alias off the partner. */
const aliasRemovals = (partnerId: string) => ({
  objectType: EAuditObjectType.PartnerAlias,
  match: { before: { path: ['partnerId'], equals: partnerId } },
});

/** A name taken off it, and a merge into it that fills in nothing, save it under other lines. */
const toVersionedPartner = ({ id, code, updatedAt }: TPartnerVersion): IVersionedRecord => ({
  ...partnerRecord(id),
  names: [code],
  updatedAt,
  alsoSavedBy: [
    { ...aliasRemovals(id), actions: [EAuditAction.Delete] },
    {
      objectType: EAuditObjectType.PartnerMergeSuggestion,
      actions: [EAuditAction.Approve],
      match: { after: { path: ['keptPartnerId'], equals: id } },
    },
  ],
});

const toVersionedAccount = (row: TAccountVersion): IVersionedRecord => ({
  ...accountRecord(row.id),
  names: [row.foreignBankName ?? row.bank.shortName, getLastDigits(row.accountNo)],
  updatedAt: row.updatedAt,
});

const toVersionedAttachment = (row: TPartnerAttachmentRow): IVersionedRecord => ({
  ...attachmentRecord(row.id),
  names: [row.storedFile.fileName],
  updatedAt: row.updatedAt,
});

const toVersionedSetting = ({ partner, company, row }: ISettingVersion): IVersionedRecord => ({
  objectType: EAuditObjectType.PartnerCompanySetting,
  companyId: company.id,
  names: [partner.code, company.name],
  updatedAt: row?.updatedAt ?? null,
  ...(row
    ? { objectId: row.id }
    : // Emptied, the row is deleted: only the values of that line tell whose setting it was.
      {
        actions: [EAuditAction.Delete],
        match: { before: { path: ['partnerId'], equals: partner.id } },
      }),
});

const doneBySomeoneElseError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.DoneBySomeoneElse,
    'Someone else did this first',
  );

/**
 * "Hai người sửa cùng lúc" and "Bấm một nút hai lần" (FIN-03 mục 6) for a partner, a bank account, a
 * file and what a company sets for a partner. Asked in the serializable transaction that writes.
 */
@Injectable()
export class PartnerVersionsService {
  constructor(
    private readonly versions: RecordVersionsService,
    private readonly cipher: PiiCipherService,
  ) {}

  /** `isSameAsSent`: the partner already holds what the edit sends. */
  assertPartnerFresh(
    tx: TClient,
    row: TPartnerVersion,
    write: IPageWrite,
    isSameAsSent: boolean,
  ): Promise<void> {
    return this.assertFresh(tx, toVersionedPartner(row), write, isSameAsSent);
  }

  /** For "Ngừng dùng" and "Dùng lại". */
  async assertPartnerMove(
    tx: TClient,
    row: TPartnerVersion,
    to: TPartnerEditableStatus,
    { expectedUpdatedAt, context }: IPageWrite,
  ): Promise<void> {
    if (expectedUpdatedAt === undefined) {
      return;
    }
    const { Active, Inactive } = EPartnerStatus;
    await this.versions.assertMove(tx, toVersionedPartner(row), expectedUpdatedAt, context, {
      current: row.status,
      from: to === Active ? Inactive : Active,
      to,
      alreadyDone: doneBySomeoneElseError,
    });
  }

  assertAccountFresh(
    tx: TClient,
    row: TAccountVersion,
    write: IPageWrite,
    isSameAsSent: boolean,
  ): Promise<void> {
    return this.assertFresh(tx, toVersionedAccount(row), write, isSameAsSent);
  }

  /** For "Ngừng dùng", "Dùng lại" and "Đặt làm mặc định" of an account. */
  async assertAccountMove(
    tx: TClient,
    row: TAccountVersion,
    flags: { isActive?: boolean; isDefault?: boolean },
    { expectedUpdatedAt, context }: IPageWrite,
  ): Promise<void> {
    if (expectedUpdatedAt === undefined) {
      return;
    }
    for (const field of ACCOUNT_FLAGS) {
      const to = flags[field];
      if (to !== undefined) {
        await this.versions.assertMove(tx, toVersionedAccount(row), expectedUpdatedAt, context, {
          field,
          current: row[field],
          from: !to,
          to,
          alreadyDone: doneBySomeoneElseError,
        });
      }
    }
  }

  assertSettingFresh(
    tx: TClient,
    setting: ISettingVersion,
    write: IPageWrite,
    isSameAsSent: boolean,
  ): Promise<void> {
    return this.assertFresh(tx, toVersionedSetting(setting), write, isSameAsSent);
  }

  /** For "Loại hồ sơ" and "Ghi chú" of a file. */
  assertAttachmentFresh(
    tx: TClient,
    row: TPartnerAttachmentRow,
    write: IPageWrite,
    isSameAsSent: boolean,
  ): Promise<void> {
    return this.assertFresh(tx, toVersionedAttachment(row), write, isSameAsSent);
  }

  /** A partner that is not there: who deleted it (MSG-CHUNG-10), or not found. */
  async refuseMissingPartner(tx: TClient, id: string, context: IAuditContext): Promise<never> {
    await this.isPartnerGone(tx, id, context, false);
    throw new NotFoundException('Partner not found');
  }

  /** The same for a deletion, which is done already when the caller sends it again. */
  async assertPartnerDeletedByCaller(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<void> {
    if (!(await this.isPartnerGone(tx, id, context, true))) {
      throw new NotFoundException('Partner not found');
    }
  }

  async refuseMissingAccount(tx: TClient, id: string, context: IAuditContext): Promise<never> {
    await this.isAccountGone(tx, id, context, false);
    throw new NotFoundException('Bank account not found');
  }

  async assertAccountDeletedByCaller(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<void> {
    if (!(await this.isAccountGone(tx, id, context, true))) {
      throw new NotFoundException('Bank account not found');
    }
  }

  async refuseMissingAttachment(tx: TClient, id: string, context: IAuditContext): Promise<never> {
    await this.isAttachmentGone(tx, id, context, false);
    throw new NotFoundException('The partner has no such file');
  }

  async assertAttachmentRemovedByCaller(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<void> {
    if (!(await this.isAttachmentGone(tx, id, context, true))) {
      throw new NotFoundException('The partner has no such file');
    }
  }

  /** The same for an alias, by the name the page sends: case and spaces ignored (QT-18). */
  async assertAliasRemovedByCaller(
    tx: TClient,
    partnerId: string,
    name: string,
    context: IAuditContext,
  ): Promise<void> {
    const removed = await this.findRemovedAlias(tx, partnerId, name);
    const settled =
      removed &&
      (await this.versions.settleMissing(tx, removed, context, {
        isDelete: true,
        namesOf: (removal) => [readLoggedText(removal, 'name')],
      }));
    if (settled === null) {
      throw new NotFoundException('The partner has no such alias');
    }
  }

  /** The same for an old code: the log keeps its removal as a change of the partner. */
  async assertOldCodeRemovedByCaller(
    tx: TClient,
    partnerId: string,
    code: string,
    context: IAuditContext,
  ): Promise<void> {
    const removed: ISharedRecord = {
      ...partnerRecord(partnerId),
      part: 'PARTNER_OLD_CODE',
      match: { before: { path: ['oldCode'], equals: code } },
    };
    const settled = await this.versions.settleMissing(tx, removed, context, {
      isDelete: true,
      namesOf: () => [code],
    });
    if (settled === null) {
      throw new NotFoundException('The partner has no such old code');
    }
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

  private async assertFresh(
    tx: TClient,
    record: IVersionedRecord,
    { expectedUpdatedAt, context }: IPageWrite,
    isSameAsSent: boolean,
  ): Promise<void> {
    if (expectedUpdatedAt !== undefined) {
      await this.versions.assertFresh(tx, record, expectedUpdatedAt, context, isSameAsSent);
    }
  }

  /** Whether the caller deleted it and does so again; refused when it is gone for anything else. */
  private async isPartnerGone(
    tx: TClient,
    id: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<boolean> {
    const settled = await this.versions.settleMissing(tx, partnerRecord(id), context, {
      isDelete,
      namesOf: (removal) => [readLoggedText(removal, 'code')],
    });
    return settled !== null;
  }

  /** The last alias of that name taken off the partner: its row is gone, the log has both. */
  private async findRemovedAlias(
    tx: TClient,
    partnerId: string,
    name: string,
  ): Promise<ISharedRecord | null> {
    const { objectType, match } = aliasRemovals(partnerId);
    const lines = await tx.auditLog.findMany({
      where: { objectType, action: EAuditAction.Delete, ...match },
      orderBy: { seq: 'desc' },
      select: { objectId: true, before: true },
    });
    const nameKey = normalizePartnerNameKey(name);
    const line = lines.find(
      ({ before }) => normalizePartnerNameKey(String(valuesOf(before).name)) === nameKey,
    );
    return line?.objectId ? { objectType, objectId: line.objectId } : null;
  }

  private async isAccountGone(
    tx: TClient,
    id: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<boolean> {
    const settled = await this.versions.settleMissing(tx, accountRecord(id), context, {
      isDelete,
      namesOf: (removal) => this.nameDeletedAccount(tx, removal),
    });
    return settled !== null;
  }

  private async isAttachmentGone(
    tx: TClient,
    id: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<boolean> {
    const settled = await this.versions.settleMissing(tx, attachmentRecord(id), context, {
      isDelete,
      namesOf: async (removal) => {
        const file = await tx.storedFile.findUnique({
          where: { id: readLoggedText(removal, 'storedFileId') },
          select: { fileName: true },
        });
        return [file?.fileName ?? ''];
      },
    });
    return settled !== null;
  }

  /** As a row of the page names it. The log keeps the number encrypted. */
  private async nameDeletedAccount(tx: TClient, removal: IRecordRemoval): Promise<TRecordNames> {
    const bank = await tx.bank.findUnique({
      where: { id: readLoggedText(removal, 'bankId') },
      select: { shortName: true },
    });
    const accountNo = this.cipher.decrypt(readLoggedText(removal, 'accountNo'));
    return [
      readLoggedText(removal, 'foreignBankName') || (bank?.shortName ?? ''),
      getLastDigits(accountNo),
    ];
  }
}
