import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  EPartnerKind,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { PARTNER_BANK_ACCOUNT_ADDED_ORDER } from './partner-bank-account.view';

type TClient = Prisma.TransactionClient;
export type TAuditValues = Record<string, unknown>;

/**
 * What the log keeps of a partner: its fields and its groups. Its aliases and bank accounts have
 * lines of their own.
 */
export const PARTNER_AUDIT_SELECT = {
  code: true,
  name: true,
  shortName: true,
  kind: true,
  isCustomer: true,
  isSupplier: true,
  isForeign: true,
  taxCode: true,
  identityNo: true,
  otherIdentityNos: true,
  address: true,
  phone: true,
  email: true,
  contactName: true,
  receivableCreditDays: true,
  payableCreditDays: true,
  note: true,
  status: true,
  source: true,
  internalCompanyId: true,
  mergedIntoId: true,
  groups: { select: { groupId: true }, orderBy: { groupId: 'asc' } },
} as const satisfies Prisma.PartnerSelect;

/** What the log keeps of a bank account, with the partner it belongs to. */
export const BANK_ACCOUNT_AUDIT_SELECT = {
  id: true,
  bankId: true,
  foreignBankName: true,
  foreignSwiftCode: true,
  accountNo: true,
  branch: true,
  accountHolder: true,
  isDefault: true,
  isActive: true,
} as const satisfies Prisma.PartnerBankAccountSelect;

/** What the log keeps of what a company sets for a partner (UC 4.7). */
export const PARTNER_COMPANY_SETTING_AUDIT_SELECT = {
  partnerId: true,
  companyId: true,
  receivableAccountCode: true,
  payableAccountCode: true,
  creditLimit: true,
  receivableCreditDays: true,
  payableCreditDays: true,
} as const satisfies Prisma.PartnerCompanySettingSelect;

type TPartnerAuditRow = Prisma.PartnerGetPayload<{ select: typeof PARTNER_AUDIT_SELECT }>;

type TSettingAuditRow = Prisma.PartnerCompanySettingGetPayload<{
  select: typeof PARTNER_COMPANY_SETTING_AUDIT_SELECT;
}>;

/** The limit as text, so the log keeps and compares it exactly. */
export const toSettingAuditValues = (setting: TSettingAuditRow): TAuditValues => ({
  // Each audited column named: a row read with more (its id, when it was saved) logs no more.
  partnerId: setting.partnerId,
  companyId: setting.companyId,
  receivableAccountCode: setting.receivableAccountCode,
  payableAccountCode: setting.payableAccountCode,
  creditLimit: setting.creditLimit === null ? null : setting.creditLimit.toString(),
  receivableCreditDays: setting.receivableCreditDays,
  payableCreditDays: setting.payableCreditDays,
});

/**
 * A person's tax code is personal data, logged encrypted under the name FIN-21 gives it
 * (QT-34); an organization's is logged as it is.
 */
export const auditTaxCode = (kind: EPartnerKind, taxCode: string | null): TAuditValues =>
  kind === EPartnerKind.Individual ? { personalTaxCode: taxCode } : { taxCode };

/** What the log keeps of a partner, with its groups by id. */
export const toPartnerAuditValues = ({
  groups,
  taxCode,
  ...fields
}: TPartnerAuditRow): TAuditValues => ({
  ...fields,
  ...auditTaxCode(fields.kind, taxCode),
  groupIds: groups.map(({ groupId }) => groupId),
});

/** The fields whose value changed, before and after; `null` when none did. */
export const diffAuditValues = (
  before: TAuditValues,
  after: TAuditValues,
): { before: TAuditValues; after: TAuditValues } | null => {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]),
  );
  if (keys.length === 0) {
    return null;
  }
  const pick = (values: TAuditValues): TAuditValues =>
    Object.fromEntries(keys.map((key) => [key, values[key] ?? null]));
  return { before: pick(before), after: pick(after) };
};

/** A line of FIN-03. Partners are shared by every company; a code change request is not. */
export const partnerAuditEntry = (
  action: EAuditAction,
  objectType: EAuditObjectType,
  objectId: string | null,
  values: { before?: TAuditValues | null; after?: TAuditValues | null; companyId?: string | null },
): IAuditEntry => ({
  action,
  objectType,
  module: EAuditModule.Fin03,
  objectId,
  companyId: values.companyId ?? null,
  before: values.before ?? null,
  after: values.after ?? null,
});

/**
 * The lines of an import run, which adds partners on behalf of the person who uploaded the file:
 * the import ties them together.
 */
export const composeImportAuditContext = (importId: string, actorId: string): IAuditContext => ({
  source: EAuditSource.User,
  actorId,
  companyId: null,
  ip: null,
  userAgent: null,
  traceId: importId,
  runBy: null,
});

/**
 * FIN-03 QT-18: every operation on partners is logged with its values before and after, in the
 * transaction of the operation. The partner and its accounts are read before and after the
 * change, so a line holds what changed, whichever path changed it.
 */
@Injectable()
export class PartnerAuditService {
  constructor(private readonly auditLog: AuditLogService) {}

  record(tx: TClient, context: IAuditContext, entries: IAuditEntry | IAuditEntry[]): Promise<void> {
    return this.auditLog.record(tx, context, entries);
  }

  async readPartner(tx: TClient, id: string): Promise<TAuditValues> {
    return toPartnerAuditValues(
      await tx.partner.findUniqueOrThrow({ where: { id }, select: PARTNER_AUDIT_SELECT }),
    );
  }

  /** "Thêm": the partner as it was saved, with the account an import gives it. */
  async partnerCreated(tx: TClient, context: IAuditContext, id: string): Promise<void> {
    await this.record(
      tx,
      context,
      partnerAuditEntry(EAuditAction.Create, EAuditObjectType.Partner, id, {
        after: await this.readPartner(tx, id),
      }),
    );
    await this.accountsChanged(tx, context, id, new Map());
  }

  /**
   * "Sửa", "ngừng dùng", "dùng lại", "gộp": what changed since `before`; nothing, no line. `reason`:
   * why, for an edit that needs one (QT-26 a).
   */
  async partnerChanged(
    tx: TClient,
    context: IAuditContext,
    id: string,
    before: TAuditValues,
    reason?: string,
  ): Promise<void> {
    const change = diffAuditValues(before, await this.readPartner(tx, id));
    if (change) {
      const after = reason === undefined ? change.after : { ...change.after, reason };
      await this.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Update, EAuditObjectType.Partner, id, { ...change, after }),
      );
    }
  }

  async readAccounts(tx: TClient, partnerId: string): Promise<Map<string, TAuditValues>> {
    const accounts = await tx.partnerBankAccount.findMany({
      where: { partnerId },
      select: BANK_ACCOUNT_AUDIT_SELECT,
      orderBy: PARTNER_BANK_ACCOUNT_ADDED_ORDER,
    });
    return new Map(accounts.map(({ id, ...fields }) => [id, { partnerId, ...fields }]));
  }

  /**
   * Each account of the partner added, changed or removed since `before`, the default flag that
   * moved on with them included (QT-07 c, d). A number is encrypted in the log (FIN-21 QT-34).
   */
  async accountsChanged(
    tx: TClient,
    context: IAuditContext,
    partnerId: string,
    before: ReadonlyMap<string, TAuditValues>,
  ): Promise<void> {
    const after = await this.readAccounts(tx, partnerId);
    const { PartnerBankAccount } = EAuditObjectType;
    const entries: IAuditEntry[] = [];
    for (const [id, values] of after) {
      const earlier = before.get(id);
      const change = earlier ? diffAuditValues(earlier, values) : null;
      if (!earlier) {
        entries.push(
          partnerAuditEntry(EAuditAction.Create, PartnerBankAccount, id, { after: values }),
        );
      } else if (change) {
        entries.push(
          partnerAuditEntry(EAuditAction.Update, PartnerBankAccount, id, {
            before: { partnerId, ...change.before },
            after: { partnerId, ...change.after },
          }),
        );
      }
    }
    for (const [id, values] of before) {
      if (!after.has(id)) {
        entries.push(
          partnerAuditEntry(EAuditAction.Delete, PartnerBankAccount, id, { before: values }),
        );
      }
    }
    await this.record(tx, context, entries);
  }
}
