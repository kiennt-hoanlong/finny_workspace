import {
  EDocumentNumberSource,
  EJournalEntryStatus,
  EJournalNoticeCode,
  FOREIGN_AMOUNT_DECIMALS,
  ICancelJournalEntryInput,
  ICashFlowLine,
  IJournalAttachmentInput,
  IJournalEntryInput,
  IJournalEntryLine,
  IJournalNotice,
  IReverseJournalEntryInput,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { TNormalizableLine } from './journal-line.rules';

type TCell = string | number | null;

/** A file of a draft, as it is linked or as it is sent. */
type TDraftFile = Omit<IJournalAttachmentInput, 'purpose'> & { purpose: string };

/** What whoever saves a draft decides of it, as it is saved or as it is sent. */
export interface IDraftContent extends Omit<
  IJournalEntryInput,
  'expectedDocumentNumber' | 'cashFlowOverrides' | 'lines' | 'attachments'
> {
  lines: readonly TNormalizableLine[];
  attachments: readonly TDraftFile[];
}

const composeLine = (line: TNormalizableLine) =>
  ({
    pairNo: line.pairNo,
    accountId: line.accountId,
    debit: line.debit,
    credit: line.credit,
    partnerId: line.partnerId,
    employeeId: line.employeeId,
    departmentId: line.departmentId,
    expenseItemId: line.expenseItemId,
    projectId: line.projectId,
    projectItemId: line.projectItemId,
    fundSourceId: line.fundSourceId,
    dueDate: line.dueDate,
    // The column gives "500.00" for the "500" that was typed.
    foreignAmount:
      line.foreignAmount === null
        ? null
        : new Prisma.Decimal(line.foreignAmount).toFixed(FOREIGN_AMOUNT_DECIMALS),
    rateType: line.rateType,
    description: line.description,
  }) satisfies Record<keyof TNormalizableLine, TCell>;

const composeFile = ({ storedFileId, purpose, fileCategory, note }: TDraftFile): string =>
  JSON.stringify({ storedFileId, purpose, fileCategory, note } satisfies Record<
    keyof TDraftFile,
    TCell
  >);

const composeForm = ({ lines, attachments, ...header }: IDraftContent): string =>
  JSON.stringify({
    postingDate: header.postingDate,
    documentDate: header.documentDate,
    documentTypeId: header.documentTypeId,
    documentNumberSource: header.documentNumberSource,
    // The system gives the other ones, at the posting.
    documentNumber:
      header.documentNumberSource === EDocumentNumberSource.Manual ? header.documentNumber : null,
    description: header.description,
    currencyCode: header.currencyCode,
    templateId: header.templateId,
    inputMode: header.inputMode,
    lines: lines.map(composeLine),
    attachments: attachments.map(composeFile).sort(),
  } satisfies Record<keyof IDraftContent, unknown>);

/**
 * FIN-01 mục 6 dòng 7: the draft sent again as it is saved. Both as `normalizeEntryHeader` and
 * `normalizeLine` leave them: what a save works out itself (rates, contra accounts, the number it
 * expects) is not compared.
 */
export const isSameDraft = (saved: IDraftContent, sent: IDraftContent): boolean =>
  composeForm(saved) === composeForm(sent);

/** An entry in the books as its last change left it. */
interface IChangedEntry {
  status: EJournalEntryStatus;
  version: number;
  updatedById: string;
}

/**
 * Whether one change was made since the page read the entry, by the caller, and left it in the
 * status the correction they send leaves it in: only then may the two be the same.
 */
export const isLastChangedBy = (
  entry: IChangedEntry,
  actorId: string,
  sent: { version: number; leaves: EJournalEntryStatus },
): boolean =>
  entry.updatedById === actorId &&
  entry.version === sent.version + 1 &&
  entry.status === sent.leaves;

/** "Hủy bút toán" sent again: the caller has just cancelled the entry, for the same reason. */
export const isSameCancellation = (
  entry: IChangedEntry & { cancelReason: string | null },
  actorId: string,
  { version, reason }: ICancelJournalEntryInput,
): boolean =>
  isLastChangedBy(entry, actorId, { version, leaves: EJournalEntryStatus.Cancelled }) &&
  entry.cancelReason === reason;

/** A reversal as what was asked for it left it. */
interface IMadeReversal {
  postingDate: string;
  reversalBasis: string | null;
  documentNumberSource: EDocumentNumberSource;
  documentNumber: string | null;
  basisFileIds: readonly string[];
}

const composeFileIds = (ids: readonly string[]): string => JSON.stringify([...ids].sort());

/** "Ghi đảo" sent again, the number only where one was typed (M-19). */
export const isSameReversal = (made: IMadeReversal, asked: IReverseJournalEntryInput): boolean =>
  made.postingDate === asked.postingDate &&
  made.reversalBasis === asked.reversalBasis &&
  composeFileIds(made.basisFileIds) === composeFileIds(asked.basisFileIds) &&
  (made.documentNumberSource === EDocumentNumberSource.System ||
    made.documentNumber === asked.documentNumber);

/** The cash lines of an entry, as a revision keeps them. */
interface ICashLines {
  lines: readonly Pick<IJournalEntryLine, 'id' | 'lineNo' | 'pairNo'>[];
  cashFlowLines: readonly Pick<
    ICashFlowLine,
    'lineNo' | 'groupNo' | 'partNo' | 'amount' | 'contraAccountText'
  >[];
}

/** Each group of cash lines someone split: the line it is on, and into what. */
const splitGroupsOf = ({ lines, cashFlowLines }: ICashLines) => {
  const idByNo = new Map(lines.map(({ id, lineNo }) => [lineNo, id]));
  // Only a split has a second part.
  return cashFlowLines
    .filter(({ partNo }) => partNo === 2)
    .map(({ lineNo, groupNo, contraAccountText }) => ({
      lineId: idByNo.get(lineNo) ?? '',
      split: JSON.stringify([
        contraAccountText,
        ...cashFlowLines
          .filter((part) => part.lineNo === lineNo && part.groupNo === groupNo)
          .map(({ amount }) => amount),
      ]),
    }));
};

/** The ids of the lines that have cash lines. */
const cashLineIdsOf = ({ lines, cashFlowLines }: ICashLines): Set<string> => {
  const lineNos = new Set(cashFlowLines.map(({ lineNo }) => lineNo));
  return new Set(lines.filter(({ lineNo }) => lineNos.has(lineNo)).map(({ id }) => id));
};

/**
 * What an amendment says of the cash lines it put back together (QT-79), once for each line: a split
 * no longer there, on a line that still has cash lines to split. The number of a group does not tell
 * it, since it changes with the contra lines. In a pair the first line stays the debit: turned
 * around, its cash is on the other line, which is then the one to split.
 */
export const findSplitResets = (before: ICashLines, after: ICashLines): IJournalNotice[] => {
  const [hadCash, hasCash] = [cashLineIdsOf(before), cashLineIdsOf(after)];
  const findCashLine = (lineId: string) => {
    const line = after.lines.find(({ id }) => id === lineId);
    if (line === undefined || hasCash.has(lineId)) {
      return line;
    }
    return after.lines.find(
      ({ id, pairNo }) =>
        pairNo !== null && pairNo === line.pairNo && hasCash.has(id) && !hadCash.has(id),
    );
  };
  const left = splitGroupsOf(after);
  const lineNos = splitGroupsOf(before).flatMap(({ lineId, split }) => {
    const index = left.findIndex((group) => group.lineId === lineId && group.split === split);
    if (index >= 0) {
      left.splice(index, 1);
      return [];
    }
    const line = findCashLine(lineId);
    return line === undefined ? [] : [line.lineNo];
  });
  return [...new Set(lineNos)].map((lineNo) => ({
    code: EJournalNoticeCode.CashFlowSplitReset,
    lineNo,
  }));
};
