import {
  DEFAULT_SUGGESTED_PATTERN,
  EAuditModule,
  IVoucherAttachmentRule,
  IVoucherType,
  IVoucherTypeDetail,
  NUMBERING_DEFAULT_SEQ_LENGTH,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IStoredVoucherTypeFacts } from './voucher-type.rules';

export const ATTACHMENT_RULE_SELECT = {
  id: true,
  voucherTypeId: true,
  voucherType: { select: { code: true } },
  companyId: true,
  company: { select: { id: true, name: true } },
  attachmentRequired: true,
  requiredSince: true,
  note: true,
  updatedAt: true,
} satisfies Prisma.VoucherAttachmentRuleSelect;

export type TAttachmentRuleRow = Prisma.VoucherAttachmentRuleGetPayload<{
  select: typeof ATTACHMENT_RULE_SELECT;
}>;

export const VOUCHER_TYPE_SELECT = {
  id: true,
  code: true,
  name: true,
  defaultPrefix: true,
  suggestedPattern: true,
  suggestedSeqLength: true,
  defaultResetCycle: true,
  moduleCode: true,
  tt99FormNo: true,
  isCustomForm: true,
  retention: true,
  isDirectPosting: true,
  isSystem: true,
  status: true,
  updatedAt: true,
  attachmentRules: { where: { companyId: null }, select: { attachmentRequired: true } },
  // QT-02: what makes a type "used"; 3h: only the entries.
  _count: {
    select: {
      journalEntries: true,
      misaVersionEntries: true,
      sampleEntries: true,
      defaultAccounts: true,
      numberingRules: true,
      documentNumberSequences: true,
    },
  },
} satisfies Prisma.VoucherTypeSelect;

export type TVoucherTypeRow = Prisma.VoucherTypeGetPayload<{ select: typeof VOUCHER_TYPE_SELECT }>;

const MODULES: ReadonlySet<string> = new Set(Object.values(EAuditModule));

const isAuditModule = (value: string): value is EAuditModule => MODULES.has(value);

/** An entry has the type, in either version of the books. */
const hasDocuments = ({ _count: count }: TVoucherTypeRow): boolean =>
  count.journalEntries + count.misaVersionEntries > 0;

export const isVoucherTypeUsed = ({ _count: count }: TVoucherTypeRow): boolean =>
  Object.values(count).some((rows) => rows > 0);

export const toStoredFacts = (row: TVoucherTypeRow): IStoredVoucherTypeFacts => ({
  code: row.code,
  name: row.name,
  retention: row.retention,
  isCustomForm: row.isCustomForm,
  isSystem: row.isSystem,
  isUsed: isVoucherTypeUsed(row),
  hasDocuments: hasDocuments(row),
});

export const toVoucherTypeView = (row: TVoucherTypeRow): IVoucherType => ({
  id: row.id,
  code: row.code,
  name: row.name,
  defaultPrefix: row.defaultPrefix,
  // Every write fills both (QT-43 d); a row written before reads as the defaults.
  suggestedPattern: row.suggestedPattern ?? DEFAULT_SUGGESTED_PATTERN,
  suggestedSeqLength: row.suggestedSeqLength ?? NUMBERING_DEFAULT_SEQ_LENGTH,
  defaultResetCycle: row.defaultResetCycle,
  moduleCode: row.moduleCode !== null && isAuditModule(row.moduleCode) ? row.moduleCode : null,
  tt99FormNo: row.tt99FormNo,
  isCustomForm: row.isCustomForm,
  retention: row.retention,
  isDirectPosting: row.isDirectPosting,
  isSystem: row.isSystem,
  status: row.status,
  attachmentRequired: row.attachmentRules[0]?.attachmentRequired ?? false,
  isUsed: isVoucherTypeUsed(row),
  hasDocuments: hasDocuments(row),
  updatedAt: row.updatedAt.toISOString(),
});

export const toAttachmentRuleView = (row: TAttachmentRuleRow): IVoucherAttachmentRule => ({
  id: row.id,
  company: row.company,
  attachmentRequired: row.attachmentRequired,
  note: row.note,
  requiredSince: row.requiredSince && fromDateColumn(row.requiredSince),
  updatedAt: row.updatedAt.toISOString(),
});

/** The shared rule first, then the companies' own by company name. */
export const toVoucherTypeDetail = (
  row: TVoucherTypeRow,
  rules: readonly TAttachmentRuleRow[],
): IVoucherTypeDetail => ({
  ...toVoucherTypeView(row),
  attachmentRules: [...rules]
    .sort((a, b) => {
      if (a.company === null || b.company === null) {
        return a.company === null ? -1 : 1;
      }
      return a.company.name.localeCompare(b.company.name, 'vi');
    })
    .map(toAttachmentRuleView),
});
