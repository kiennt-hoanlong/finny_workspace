import {
  EJournalEntryStatus,
  EMisaExportBlockerCode,
  EMisaExportSheet,
  IMisaExportBlocker,
} from '@finny/shared';
import { IJournalPair, IPairableLine, splitIntoPairs } from './journal-pairs.rules';
import { IMisaVoucherRow } from './misa-export-template';
import {
  EMisaRuleOutcome,
  IMisaRuleConditions,
  TMisaRuleChoice,
  TMisaRulePicker,
} from './misa-mapping.rules';

/** An entry as far as "has it changed since" goes. */
export interface IMisaEntryState {
  id: string;
  entryNumber: string;
  entryNumberSeq: number;
  postingDate: string;
  status: EJournalEntryStatus;
  checksum: string;
}

export interface IMisaEntryLine extends IPairableLine, IMisaRuleConditions {
  accountId: string;
  /** The account of Finny, which the second sheet and the refusals name. */
  accountCode: string;
  /** The code the partner has today; of a merged one, the code of the partner kept (QT-89 c). */
  partnerCode: string | null;
  description: string | null;
}

/** An entry in the books of the period, with its lines in order. */
export interface IMisaPeriodEntry extends IMisaEntryState {
  documentDate: string;
  description: string;
  lines: IMisaEntryLine[];
}

/** An entry in an earlier export of the company. */
export interface IMisaEarlierRow {
  journalEntryId: string;
  exportNo: number;
  periodId: string;
  sheet: EMisaExportSheet;
  checksumAtExport: string;
  statusAtExport: EJournalEntryStatus;
}

/** An entry of the second sheet: typed into MISA by hand (QT-89 e). */
export type TMisaManualEntry = IMisaPeriodEntry;

export interface IMisaMainEntry {
  entry: IMisaPeriodEntry;
  /** The first export that held the entry; `null` when this one is it (QT-89 j). */
  firstExportNo: number | null;
  rows: IMisaVoucherRow[];
}

/** What an export of the period holds, or why there can be none. */
export interface IMisaExportPlan {
  blockers: IMisaExportBlocker[];
  main: IMisaMainEntry[];
  manual: TMisaManualEntry[];
  /** The rules that gave an account, or sent an entry to the second sheet. */
  ruleIds: string[];
  entryCount: number;
  /** Rows of the first two sheets (QT-89 f, g). */
  lineCount: number;
}

const { NoEntries, NothingNew, AccountMappingUnconfirmed, AccountRuleMissing } =
  EMisaExportBlockerCode;

const blockedPeriod = (code: EMisaExportBlockerCode): IMisaExportPlan => ({
  blockers: [{ code, accountCode: null, postingDate: null }],
  main: [],
  manual: [],
  ruleIds: [],
  entryCount: 0,
  lineCount: 0,
});

/** Whether the export gave the data of the entry, not just its number and what became of it. */
export const isExportedRow = ({ sheet }: Pick<IMisaEarlierRow, 'sheet'>): boolean =>
  sheet !== EMisaExportSheet.CompareOnly;

/** By entry, the first export that held it, whatever the period it was made for. */
export const composeFirstExportNos = (rows: readonly IMisaEarlierRow[]): Map<string, number> => {
  const first = new Map<string, number>();
  rows.filter(isExportedRow).forEach(({ journalEntryId, exportNo }) => {
    first.set(journalEntryId, Math.min(first.get(journalEntryId) ?? exportNo, exportNo));
  });
  return first;
};

interface IChosenLine {
  line: IMisaEntryLine;
  choice: TMisaRuleChoice;
}

interface IChosenEntry {
  entry: IMisaPeriodEntry;
  lines: IChosenLine[];
}

const isManual = ({ choice }: IChosenLine): boolean => choice.outcome === EMisaRuleOutcome.Manual;

/** QT-89 d: each account once per reason, by its code, with the first day it has no rule on. */
const findAccountBlockers = (entries: readonly IChosenEntry[]): IMisaExportBlocker[] => {
  const blockers = new Map<string, IMisaExportBlocker>();
  entries.forEach(({ entry: { postingDate }, lines }) => {
    lines.forEach(({ line: { accountCode }, choice: { outcome } }) => {
      if (outcome === EMisaRuleOutcome.Unconfirmed) {
        blockers.set(`${accountCode} ${AccountMappingUnconfirmed}`, {
          code: AccountMappingUnconfirmed,
          accountCode,
          postingDate: null,
        });
      }
      if (outcome === EMisaRuleOutcome.Missing) {
        const key = `${accountCode} ${AccountRuleMissing}`;
        const known = blockers.get(key)?.postingDate ?? postingDate;
        blockers.set(key, {
          code: AccountRuleMissing,
          accountCode,
          postingDate: known < postingDate ? known : postingDate,
        });
      }
    });
  });
  return [...blockers.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, value]) => value);
};

const indexByLineNo = <T>(
  lines: readonly IChosenLine[],
  toValue: (line: IChosenLine) => T,
): ReadonlyMap<number, T> => new Map(lines.map((chosen) => [chosen.line.lineNo, toValue(chosen)]));

/** Of the two lines of a pair, the one that tells it from the other pairs of the entry. */
const findDetailLineNo = (pair: IJournalPair, pairs: readonly IJournalPair[]): number => {
  const ofDebit = pairs.filter(({ debitLineNo }) => debitLineNo === pair.debitLineNo).length;
  const ofCredit = pairs.filter(({ creditLineNo }) => creditLineNo === pair.creditLineNo).length;
  return ofDebit <= ofCredit ? pair.debitLineNo : pair.creditLineNo;
};

/** The rows of an entry on the first sheet: one for each debit against a credit (QT-16). */
const composeVoucherRows = ({ entry, lines }: IChosenEntry): IMisaVoucherRow[] => {
  const pairs = splitIntoPairs(entry.lines);
  const misaCodes = indexByLineNo(lines, ({ choice }) =>
    choice.outcome === EMisaRuleOutcome.Transfer ? choice.misaAccountCode : '',
  );
  const partnerCodes = indexByLineNo(lines, ({ line }) => line.partnerCode);
  const descriptions = indexByLineNo(lines, ({ line }) => line.description);
  return pairs.map((pair) => {
    const { debitLineNo, creditLineNo, amount } = pair;
    const detail = findDetailLineNo(pair, pairs);
    const other = detail === debitLineNo ? creditLineNo : debitLineNo;
    return {
      postingDate: entry.postingDate,
      documentDate: entry.documentDate,
      entryNumber: entry.entryNumber,
      entryDescription: entry.description,
      description: descriptions.get(detail) ?? descriptions.get(other) ?? entry.description,
      debitAccountCode: misaCodes.get(debitLineNo) ?? '',
      creditAccountCode: misaCodes.get(creditLineNo) ?? '',
      amount,
      debitPartnerCode: partnerCodes.get(debitLineNo) ?? null,
      creditPartnerCode: partnerCodes.get(creditLineNo) ?? null,
    };
  });
};

const collectRuleIds = (entries: readonly IChosenEntry[]): string[] => {
  const ids = entries.flatMap(({ lines }) => {
    // What sent the entry to the second sheet is the only rule used there: it names no MISA account.
    const used = lines.some(isManual) ? lines.filter(isManual) : lines;
    return used.flatMap(({ choice }) => ('ruleId' in choice ? [choice.ruleId] : []));
  });
  return [...new Set(ids)].sort();
};

export interface IMisaExportAsk {
  /** The entries in the books of the period, in the order of the file. */
  entries: readonly IMisaPeriodEntry[];
  onlyNew: boolean;
  firstExportNos: ReadonlyMap<string, number>;
  pickRule: TMisaRulePicker;
}

/**
 * QT-89 b to e, l: which entries go on which sheet, with their MISA accounts, or every reason why
 * the period cannot be exported. An entry with one line MISA has no account for goes whole to the
 * second sheet; an account not settled blocks the export wherever its entry would go.
 */
export const planMisaExport = ({
  entries,
  onlyNew,
  firstExportNos,
  pickRule,
}: IMisaExportAsk): IMisaExportPlan => {
  if (entries.length === 0) {
    return blockedPeriod(NoEntries);
  }
  const asked = onlyNew ? entries.filter(({ id }) => !firstExportNos.has(id)) : entries;
  if (asked.length === 0) {
    return blockedPeriod(NothingNew);
  }
  const chosen = asked.map((entry): IChosenEntry => ({
    entry,
    lines: entry.lines.map((line) => ({
      line,
      choice: pickRule({ ...line, postingDate: entry.postingDate }),
    })),
  }));
  const main = chosen
    .filter(({ lines }) => !lines.some(isManual))
    .map((item): IMisaMainEntry => ({
      entry: item.entry,
      firstExportNo: firstExportNos.get(item.entry.id) ?? null,
      rows: composeVoucherRows(item),
    }));
  const manual = chosen.filter(({ lines }) => lines.some(isManual)).map(({ entry }) => entry);
  return {
    blockers: findAccountBlockers(chosen),
    main,
    manual,
    ruleIds: collectRuleIds(chosen),
    entryCount: asked.length,
    lineCount:
      main.reduce((total, { rows }) => total + rows.length, 0) +
      manual.reduce((total, { lines }) => total + lines.length, 0),
  };
};
