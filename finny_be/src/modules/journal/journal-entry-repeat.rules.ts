import {
  EDocumentNumberSource,
  FOREIGN_AMOUNT_DECIMALS,
  IJournalAttachmentInput,
  IJournalEntryInput,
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
