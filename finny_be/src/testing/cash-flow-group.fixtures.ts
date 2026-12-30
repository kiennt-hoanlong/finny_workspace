/**
 * What the specs of the cash lines of an entry start from: Nợ 331 Minh An 20.000.000 / Có 1121 on
 * line 3, which the mapping puts under "Tiền chi trả cho người cung cấp" (b03-02).
 */
import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import type { TCashFlowGroupLine } from '../modules/journal/cash-flow-line-group';
import type { TCashFlowSource } from '../modules/journal/cash-flow-line.rules';
import type { IClassifiedCashFlowPart } from '../modules/journal/journal-cash-flow.rules';

/** The part of the payment, as the lines of the entry and the mapping give it now. */
export const cashFlowPart = (
  over: Partial<IClassifiedCashFlowPart> = {},
): IClassifiedCashFlowPart => ({
  cashLineNo: 3,
  direction: ECashFlowDirection.Out,
  contraLineNo: 1,
  contraAccountId: 'acc-331',
  contraAccountCode: '331',
  contraPartnerId: 'minh-an',
  amount: 20_000_000,
  classification: ECashFlowClassification.Classified,
  indicatorId: 'b03-02',
  mappingRowId: null,
  mappingLabel: null,
  isInternal: false,
  isByCurrencyRule: false,
  ...over,
});

/** What a cash line keeps of the part it was made of. */
export const cashFlowSource = (over: Partial<TCashFlowSource> = {}): TCashFlowSource => ({
  cashLineNo: 3,
  contraLineNo: 1,
  contraAccountId: 'acc-331',
  amount: 20_000_000,
  mappingRowId: null,
  mappingLabel: null,
  isByCurrencyRule: false,
  origin: null,
  ...over,
});

/** The cash line of the payment, as it is saved. */
export const savedCashLine = (over: Partial<TCashFlowGroupLine> = {}): TCashFlowGroupLine => ({
  id: 'cf-1',
  version: 1,
  companyId: 'mindra',
  journalEntryId: 'entry',
  journalLineId: 'line-3',
  groupNo: 1,
  partNo: 1,
  direction: ECashFlowDirection.Out,
  amount: new Prisma.Decimal(20_000_000),
  contraAccountIds: ['acc-331'],
  contraAccountText: '331',
  contraPartnerId: 'minh-an',
  contraPartner: { internalCompanyId: null },
  classification: ECashFlowClassification.Classified,
  indicatorId: 'b03-02',
  indicator: { code: '02' },
  source: ECashFlowIndicatorSource.Auto,
  autoClassification: ECashFlowClassification.Classified,
  autoIndicatorId: 'b03-02',
  sources: [cashFlowSource()],
  editedById: null,
  editedAt: null,
  editReason: null,
  journalLine: { lineNo: 3, pairNo: null, accountId: 'acc-1121', account: { code: '1121' } },
  ...over,
});

/** The cash lines an accountant split the payment into, one for each amount. */
export const savedSplit = (
  amounts: readonly number[],
  over: Partial<TCashFlowGroupLine> = {},
): TCashFlowGroupLine[] =>
  amounts.map((amount, index) =>
    savedCashLine({
      id: `cf-1-${index + 1}`,
      partNo: index + 1,
      amount: new Prisma.Decimal(amount),
      source: ECashFlowIndicatorSource.Accountant,
      ...over,
    }),
  );
