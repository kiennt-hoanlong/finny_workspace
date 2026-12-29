import { EApiErrorCode, EAuditObjectType, ECatalogStatus } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  IVersionedRecord,
  readLoggedText,
  RecordVersionsService,
  TRecordNames,
  TWriteVerdict,
} from '../access-control/record-versions.service';
import { IRecordRemoval, StaleRecordService } from '../access-control/stale-record.service';
import { voucherTypeConflict } from './voucher-type.errors';
import {
  ATTACHMENT_RULE_SELECT,
  TAttachmentRuleRow,
  TVoucherTypeRow,
  VOUCHER_TYPE_SELECT,
} from './voucher-type.view';

type TClient = Prisma.TransactionClient;

/** An attachment rule a route names, under its type. */
export interface IAttachmentRuleTarget {
  voucherTypeId: string;
  ruleId: string;
}

const typeRecord = (id: string) => ({ objectType: EAuditObjectType.VoucherType, objectId: id });

/** Its lines name the company of an own rule, and none for the shared rule. */
const ruleRecord = (id: string) => ({
  objectType: EAuditObjectType.VoucherAttachmentRule,
  objectId: id,
  isAnyCompany: true,
});

const toVersioned = ({ id, code, updatedAt }: TVoucherTypeRow): IVersionedRecord => ({
  ...typeRecord(id),
  names: [code],
  updatedAt,
});

/**
 * A voucher type or one of its attachment rules changed or deleted since the page read it (FIN-01
 * mục 6 dòng 7), or moved already (dòng 12).
 */
@Injectable()
export class VoucherTypeVersionsService {
  constructor(
    private readonly versions: RecordVersionsService,
    private readonly staleRecords: StaleRecordService,
  ) {}

  /** The type to write; one deleted since names who deleted it. */
  async findType(tx: TClient, id: string, context: IAuditContext): Promise<TVoucherTypeRow> {
    const row = await this.loadType(tx, id);
    if (!row) {
      await this.isTypeGone(tx, id, context, false);
      throw new NotFoundException('Voucher type not found');
    }
    return row;
  }

  /** The type to delete; `null` when the caller has deleted it already. */
  async findTypeToDelete(
    tx: TClient,
    id: string,
    context: IAuditContext,
  ): Promise<TVoucherTypeRow | null> {
    const row = await this.loadType(tx, id);
    if (!row && !(await this.isTypeGone(tx, id, context, true))) {
      throw new NotFoundException('Voucher type not found');
    }
    return row;
  }

  /** `isSameAsSent`: the type already holds what the edit sends. */
  assertTypeFresh(
    tx: TClient,
    row: TVoucherTypeRow,
    expectedUpdatedAt: string,
    context: IAuditContext,
    isSameAsSent = false,
  ): Promise<TWriteVerdict> {
    const record = toVersioned(row);
    return this.versions.assertFresh(tx, record, expectedUpdatedAt, context, isSameAsSent);
  }

  assertTypeMove(
    tx: TClient,
    row: TVoucherTypeRow,
    { from, to }: { from: ECatalogStatus; to: ECatalogStatus },
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<TWriteVerdict> {
    return this.versions.assertMove(tx, toVersioned(row), expectedUpdatedAt, context, {
      current: row.status,
      from,
      to,
      alreadyDone: () =>
        voucherTypeConflict(EApiErrorCode.VoucherTypeStatusChanged, [row.code, row.status]),
    });
  }

  /** The rule to write; one removed since, alone or with its type, names who did it. */
  async findRule(
    tx: TClient,
    target: IAttachmentRuleTarget,
    context: IAuditContext,
  ): Promise<TAttachmentRuleRow> {
    const row = await this.loadRule(tx, target);
    if (!row) {
      await this.isRuleGone(tx, target, context, false);
      throw new NotFoundException('Attachment rule not found');
    }
    return row;
  }

  /** The rule to delete; `null` when the caller has deleted it already. */
  async findRuleToDelete(
    tx: TClient,
    target: IAttachmentRuleTarget,
    context: IAuditContext,
  ): Promise<TAttachmentRuleRow | null> {
    const row = await this.loadRule(tx, target);
    if (!row && !(await this.isRuleGone(tx, target, context, true))) {
      throw new NotFoundException('Attachment rule not found');
    }
    return row;
  }

  /** `isSameAsSent`: the rule already holds what the edit sends. */
  assertRuleFresh(
    tx: TClient,
    { id, voucherType, company, updatedAt }: TAttachmentRuleRow,
    expectedUpdatedAt: string,
    context: IAuditContext,
    isSameAsSent = false,
  ): Promise<TWriteVerdict> {
    const names: TRecordNames = [voucherType.code, company?.name];
    const record = { ...ruleRecord(id), names, updatedAt };
    return this.versions.assertFresh(tx, record, expectedUpdatedAt, context, isSameAsSent);
  }

  private loadType(tx: TClient, id: string): Promise<TVoucherTypeRow | null> {
    return tx.voucherType.findUnique({ where: { id }, select: VOUCHER_TYPE_SELECT });
  }

  private loadRule(
    tx: TClient,
    { voucherTypeId, ruleId }: IAttachmentRuleTarget,
  ): Promise<TAttachmentRuleRow | null> {
    return tx.voucherAttachmentRule.findFirst({
      where: { id: ruleId, voucherTypeId },
      select: ATTACHMENT_RULE_SELECT,
    });
  }

  /** Whether the caller deleted it and does so again; refused when it is gone for anything else. */
  private async isTypeGone(
    tx: TClient,
    id: string,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<boolean> {
    const settled = await this.versions.settleMissing(tx, typeRecord(id), context, {
      isDelete,
      namesOf: (removal) => [readLoggedText(removal, 'code')],
    });
    return settled !== null;
  }

  private async isRuleGone(
    tx: TClient,
    { voucherTypeId, ruleId }: IAttachmentRuleTarget,
    context: IAuditContext,
    isDelete: boolean,
  ): Promise<boolean> {
    const settled = await this.versions.settleMissing(tx, ruleRecord(ruleId), context, {
      isDelete,
      namesOf: async (removal) => [
        await this.readTypeCode(tx, voucherTypeId, context),
        await this.readCompanyName(tx, removal),
      ],
    });
    return settled !== null;
  }

  /** The line of a rule names neither its type nor its company in words. The type may be gone too. */
  private async readTypeCode(tx: TClient, id: string, context: IAuditContext): Promise<string> {
    const type = await tx.voucherType.findUnique({ where: { id }, select: { code: true } });
    if (type) {
      return type.code;
    }
    const removal = await this.staleRecords.describeRemoval(tx, typeRecord(id), context);
    return removal ? readLoggedText(removal, 'code') : '';
  }

  private async readCompanyName(tx: TClient, { companyId }: IRecordRemoval): Promise<string> {
    const company =
      companyId === null
        ? null
        : await tx.company.findUnique({ where: { id: companyId }, select: { name: true } });
    return company?.name ?? '';
  }
}
