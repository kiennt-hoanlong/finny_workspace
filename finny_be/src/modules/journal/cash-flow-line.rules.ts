import {
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowSkipReason,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  ICashFlowIndicatorChoice,
  ICashFlowLineRef,
} from '@finny/shared';
import { z } from 'zod';
import { isPayrollLine } from './journal-payroll.rules';

/** What decides whether the cash lines of an entry may change now (data-design 5.7). */
export interface ICashFlowEditFacts {
  status: EJournalEntryStatus;
  /** M-18: the entry is a reversal, and the line none of its own (`CashFlowMirrorService`). */
  isOfOriginal: boolean;
  periodIsOpen: boolean;
  /** Whether the period of the posted reversal of the entry is open; `null` when it has none. */
  reversalPeriodIsOpen: boolean | null;
}

/** Why a cash line cannot change, whatever the version sent: the code its write gets. */
export type TCashFlowEditRefusal =
  | typeof ECashFlowSkipReason.EntryNotPosted
  | typeof ECashFlowSkipReason.EntryIsReversal
  | typeof ECashFlowSkipReason.PeriodLocked;

const { Posted, Reversed } = EJournalEntryStatus;

/**
 * Data-design 5.7, in its order: the entry is posted or reversed; the line is not one a reversal has
 * of its original; its period is open. A reversed entry also needs the period of its reversal open,
 * since a change on the original is made on the reversal too, so that both still cancel out on B03
 * (QT-78 f).
 */
export const findCashFlowEditRefusal = (facts: ICashFlowEditFacts): TCashFlowEditRefusal | null => {
  if (facts.status !== Posted && facts.status !== Reversed) {
    return ECashFlowSkipReason.EntryNotPosted;
  }
  if (facts.isOfOriginal) {
    return ECashFlowSkipReason.EntryIsReversal;
  }
  if (!facts.periodIsOpen || facts.reversalPeriodIsOpen === false) {
    return ECashFlowSkipReason.PeriodLocked;
  }
  return null;
};

/**
 * `canEdit` of a row (chốt 6b A3): the line itself may change now. A write on an inactive company is
 * refused (api-catalogue section 0), so its lines are not offered either.
 */
export const canEditCashFlowLine = (
  facts: ICashFlowEditFacts & { companyIsActive: boolean },
): boolean => facts.companyIsActive && findCashFlowEditRefusal(facts) === null;

/** QT-79: an indicator goes with `CLASSIFIED` and with nothing else; "Không tính" has none. */
export const isChoiceComplete = ({ classification, indicatorId }: ICashFlowIndicatorChoice) =>
  (classification === ECashFlowClassification.Classified) === (indicatorId !== null);

/** One part merged into a cash line, as `cash_flow_lines.sources` keeps it (data-design 3.6). */
const cashFlowSourceSchema = z.object({
  contraLineNo: z.number(),
  contraAccountId: z.string(),
  amount: z.number(),
  mappingRowId: z.string().nullable(),
  mappingLabel: z.string().nullable(),
  /** Missing from the lines saved before the rule on exchange differences. */
  isByCurrencyRule: z.boolean().default(false),
});

export type TCashFlowSource = z.infer<typeof cashFlowSourceSchema>;

/** The JSON column read back as written by `JournalCashFlowService.rebuild`. */
export const readCashFlowSources = (value: unknown): TCashFlowSource[] =>
  z.array(cashFlowSourceSchema).parse(value);

/**
 * Chốt 6b A4: why the system gave the line its first indicator. A row of the FIN-02 mapping that
 * matched any part of the line wins, with the labels the rows had then; then the rule on exchange
 * differences; otherwise the module of the voucher chose (Release 1); otherwise nothing matched.
 */
export const composeAssignmentBasis = (
  sources: readonly TCashFlowSource[],
  origin: EJournalEntryOrigin,
): { basis: ECashFlowAssignmentBasis; mappingLabels: string[] } => {
  const matched = sources.filter(({ mappingRowId }) => mappingRowId !== null);
  if (matched.length > 0) {
    return {
      basis: ECashFlowAssignmentBasis.Mapping,
      mappingLabels: [
        ...new Set(
          matched.flatMap(({ mappingLabel }) => (mappingLabel === null ? [] : [mappingLabel])),
        ),
      ],
    };
  }
  if (sources.some(({ isByCurrencyRule }) => isByCurrencyRule)) {
    return { basis: ECashFlowAssignmentBasis.ForeignCurrency, mappingLabels: [] };
  }
  const basis =
    origin === EJournalEntryOrigin.SourceDocument
      ? ECashFlowAssignmentBasis.Module
      : ECashFlowAssignmentBasis.NoMatch;
  return { basis, mappingLabels: [] };
};

/** A line of the entry as far as hiding pay is concerned. */
export interface IPayrollCheckLine {
  accountCode: string;
  isPayrollItem: boolean;
}

/**
 * QT-59 d on a cash line: its text is the description of the line on the cash account, or of the
 * entry, and either may name whom the entry pays. Hidden when any line of the entry is about pay,
 * the way `maskPayrollLines` tells it; the amount stays (chốt 6b A2).
 */
export const isPayrollEntry = (
  origin: EJournalEntryOrigin,
  lines: readonly IPayrollCheckLine[],
): boolean =>
  lines.some(({ accountCode, isPayrollItem }) =>
    isPayrollLine({ entryOrigin: origin, accountCode, isPayrollItem }),
  );

/** Route 6.3: `current` names every part of the group, each at the version it has now. */
export const isGroupAsRead = (
  parts: readonly ICashFlowLineRef[],
  current: readonly ICashFlowLineRef[],
): boolean => {
  const versionById = new Map(current.map(({ id, version }) => [id, version]));
  return (
    versionById.size === current.length &&
    parts.length === current.length &&
    parts.every(({ id, version }) => versionById.get(id) === version)
  );
};

export const sumAmounts = (rows: readonly { amount: number }[]): number =>
  rows.reduce((total, { amount }) => total + amount, 0);

/** A reversal moves the money of its original the other way (QT-78 f). */
export const oppositeDirection = (direction: ECashFlowDirection): ECashFlowDirection =>
  direction === ECashFlowDirection.In ? ECashFlowDirection.Out : ECashFlowDirection.In;

/** A group of cash lines, as far as the money it stands for goes. */
export interface ICashFlowMoney {
  cashAccountId: string;
  /** By account code. */
  contraAccountIds: readonly string[];
  contraPartnerId: string | null;
  direction: ECashFlowDirection;
  /** Of every part. */
  amount: number;
}

const isSameMoney = (a: ICashFlowMoney, b: ICashFlowMoney): boolean =>
  a.cashAccountId === b.cashAccountId &&
  a.contraPartnerId === b.contraPartnerId &&
  a.direction === b.direction &&
  a.amount === b.amount &&
  a.contraAccountIds.length === b.contraAccountIds.length &&
  a.contraAccountIds.every((id, index) => id === b.contraAccountIds[index]);

/** The groups of a reversal and of its original, each in the order of its lines. */
export interface ICashFlowSides<TGroup extends ICashFlowMoney> {
  /** Of the entry of the group looked at, itself among them. */
  siblings: readonly TGroup[];
  others: readonly TGroup[];
}

/**
 * M-18: the group of the other entry that this one turns around, or is turned around by; `null` when
 * an amendment of the reversal left none. It is told by the money and not by the number of the line,
 * which an amendment moves. Of groups alike, the first goes with the first.
 */
export const findMirrorGroup = <TGroup extends ICashFlowMoney>(
  group: TGroup,
  { siblings, others }: ICashFlowSides<TGroup>,
): TGroup | null => {
  const position = siblings.filter((other) => isSameMoney(other, group)).indexOf(group);
  const turned = { ...group, direction: oppositeDirection(group.direction) };
  return others.filter((other) => isSameMoney(other, turned))[position] ?? null;
};
