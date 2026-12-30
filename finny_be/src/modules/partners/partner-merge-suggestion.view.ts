import {
  EPartnerDuplicateSignal,
  ICodedRef,
  ICreatePartnerMergeSuggestionResult,
  IPartnerMergeDecision,
  IPartnerMergeSide,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionSummary,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IPartnerLedgerFacts } from './partner-balances.service';
import {
  IPartnerBankAccountView,
  PARTNER_BANK_ACCOUNT_ORDER,
  PARTNER_BANK_ACCOUNT_VIEW_SELECT,
  toAccountView,
} from './partner-bank-account.view';
import {
  findAliasesAdded,
  findIdentityMismatches,
  isBlockedByInternalCompany,
  pickSuggestedKeep,
} from './partner-merge.rules';
import { IPartnerView, PARTNER_VIEW_SELECT, toPartnerView } from './partner.view';

/** The views below before they are written as JSON, where the dates become strings. */
export interface IPartnerMergeSuggestionSummaryView extends Omit<
  IPartnerMergeSuggestionSummary,
  'createdAt'
> {
  createdAt: Date;
}

export interface IPartnerMergeSideView extends Omit<IPartnerMergeSide, 'partner' | 'bankAccounts'> {
  partner: IPartnerView;
  bankAccounts: IPartnerBankAccountView[];
}

export interface IPartnerMergeDecisionView extends Omit<IPartnerMergeDecision, 'decidedAt'> {
  decidedAt: Date;
}

export interface IPartnerMergeSuggestionView extends Omit<
  IPartnerMergeSuggestion,
  'createdAt' | 'first' | 'second' | 'decision'
> {
  createdAt: Date;
  first: IPartnerMergeSideView;
  second: IPartnerMergeSideView;
  decision: IPartnerMergeDecisionView | null;
}

export interface ICreatePartnerMergeSuggestionResultView extends Omit<
  ICreatePartnerMergeSuggestionResult,
  'suggestion'
> {
  suggestion: IPartnerMergeSuggestionView;
}

const CODED_REF_SELECT = { id: true, code: true, name: true } as const;
const USER_REF_SELECT = { id: true, name: true } as const;

/** A partner of a suggestion in the list, and the company of the group it is marked as. */
const PARTNER_REF_SELECT = {
  ...CODED_REF_SELECT,
  status: true,
  internalCompany: { select: { id: true } },
} as const;

export const MERGE_SUGGESTION_SUMMARY_SELECT = {
  id: true,
  firstPartner: { select: PARTNER_REF_SELECT },
  secondPartner: { select: PARTNER_REF_SELECT },
  signals: true,
  origin: true,
  status: true,
  createdBy: { select: USER_REF_SELECT },
  createdAt: true,
} as const satisfies Prisma.PartnerMergeSuggestionSelect;

/** A partner on the compare page, with its bank accounts. */
export const MERGE_SIDE_SELECT = {
  ...PARTNER_VIEW_SELECT,
  bankAccounts: { select: PARTNER_BANK_ACCOUNT_VIEW_SELECT, orderBy: PARTNER_BANK_ACCOUNT_ORDER },
} as const satisfies Prisma.PartnerSelect;

export const MERGE_SUGGESTION_SELECT = {
  ...MERGE_SUGGESTION_SUMMARY_SELECT,
  firstPartner: { select: MERGE_SIDE_SELECT },
  secondPartner: { select: MERGE_SIDE_SELECT },
  decidedBy: { select: USER_REF_SELECT },
  decidedAt: true,
  rejectReason: true,
  mergedElsewhereInto: { select: CODED_REF_SELECT },
  keptPartnerId: true,
  verificationNote: true,
  movedVoucherCount: true,
  misaCompanyIds: true,
} as const satisfies Prisma.PartnerMergeSuggestionSelect;

export type TMergeSummaryRow = Prisma.PartnerMergeSuggestionGetPayload<{
  select: typeof MERGE_SUGGESTION_SUMMARY_SELECT;
}>;
export type TMergeSuggestionRow = Prisma.PartnerMergeSuggestionGetPayload<{
  select: typeof MERGE_SUGGESTION_SELECT;
}>;
export type TMergeSideRow = Prisma.PartnerGetPayload<{ select: typeof MERGE_SIDE_SELECT }>;

const SIGNALS: ReadonlySet<string> = new Set(Object.values(EPartnerDuplicateSignal));

const isSignal = (value: string): value is EPartnerDuplicateSignal => SIGNALS.has(value);

const toPartnerRef = ({ id, code, name, status }: TMergeSummaryRow['firstPartner']) => ({
  id,
  code,
  name,
  status,
});

/** QT-06 c: two partners of one company of the group count as one tax code. */
const isSameCompany = (
  { internalCompany: first }: TMergeSummaryRow['firstPartner'],
  { internalCompany: second }: TMergeSummaryRow['secondPartner'],
): boolean => first !== null && first.id === second?.id;

/** Each field named: the row of the compare page carries more, which the list does not show. */
export const toMergeSuggestionSummaryView = (
  row: TMergeSummaryRow,
): IPartnerMergeSuggestionSummaryView => ({
  id: row.id,
  first: toPartnerRef(row.firstPartner),
  second: toPartnerRef(row.secondPartner),
  signals: row.signals.filter(isSignal),
  sharesInternalCompany: isSameCompany(row.firstPartner, row.secondPartner),
  origin: row.origin,
  createdBy: row.createdBy,
  createdAt: row.createdAt,
  status: row.status,
});

/** What the page shows beside the suggestion itself, read apart from it. */
export interface IMergeSuggestionContext {
  /** The caller may confirm or reject now (QT-19 f). */
  canDecide: boolean;
  /** The companies named in the MISA reminder of a confirmed suggestion. */
  misaCompanies: ICodedRef[];
  /** What the books hold of a partner of the pair. */
  factsOf: (partnerId: string) => IPartnerLedgerFacts;
}

const toCodedRef = ({ id, code, name }: ICodedRef): ICodedRef => ({ id, code, name });

const internalCompanyOf = ({ internalCompany }: TMergeSideRow) => ({
  internalCompanyId: internalCompany === null ? null : internalCompany.id,
});

/**
 * A partner as it is now, beside the other one. What merging it would add to the other one is
 * worked out here, so the page follows the accountant's choice of the partner to keep.
 */
const toMergeSideView = (
  row: TMergeSideRow,
  other: TMergeSideRow,
  { balances, impact }: IPartnerLedgerFacts,
): IPartnerMergeSideView => {
  const { bankAccounts, ...partner } = row;
  return {
    partner: toPartnerView(partner),
    bankAccounts: bankAccounts.map((account) => toAccountView(row.kind, account)),
    balances,
    ifMerged: {
      ...impact,
      aliasesAdded: findAliasesAdded(other, row).map(({ name }) => name),
    },
  };
};

const toDecisionView = (
  row: TMergeSuggestionRow,
  misaCompanies: ICodedRef[],
): IPartnerMergeDecisionView | null => {
  if (row.decidedAt === null) {
    return null;
  }
  const { firstPartner: first, secondPartner: second } = row;
  const kept = [first, second].find(({ id }) => id === row.keptPartnerId) ?? null;
  const merged = kept && (kept.id === first.id ? second : first);
  return {
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt,
    rejectReason: row.rejectReason,
    mergedElsewhereInto: row.mergedElsewhereInto,
    kept: kept && toCodedRef(kept),
    merged: merged && toCodedRef(merged),
    movedVoucherCount: row.movedVoucherCount,
    verificationNote: row.verificationNote,
    misaCompanies,
  };
};

/** The warnings follow the partners as they are now, not as they were when it was suggested. */
export const toMergeSuggestionView = (
  row: TMergeSuggestionRow,
  { canDecide, misaCompanies, factsOf }: IMergeSuggestionContext,
): IPartnerMergeSuggestionView => {
  const { firstPartner: first, secondPartner: second } = row;
  return {
    ...toMergeSuggestionSummaryView(row),
    first: toMergeSideView(first, second, factsOf(first.id)),
    second: toMergeSideView(second, first, factsOf(second.id)),
    suggestedKeepId: pickSuggestedKeep(first, second).id,
    identityMismatches: findIdentityMismatches(first, second),
    isBlockedByInternalCompany: isBlockedByInternalCompany(
      internalCompanyOf(first),
      internalCompanyOf(second),
    ),
    decision: toDecisionView(row, misaCompanies),
    viewer: { canDecide },
  };
};
