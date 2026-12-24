import { ISampleEntry } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ISampleEntryMatchFacts } from './sample-entry.rules';

const REF_SELECT = { id: true, code: true, name: true } as const;

/** The columns of an entry, its lines with their accounts, and what points to it. */
export const SAMPLE_ENTRY_SELECT = {
  id: true,
  code: true,
  name: true,
  voucherTypeId: true,
  expenseItemId: true,
  description: true,
  keywords: true,
  isSeeded: true,
  status: true,
  updatedAt: true,
  voucherType: { select: REF_SELECT },
  expenseItem: { select: REF_SELECT },
  lines: {
    select: {
      lineNo: true,
      debitAccountId: true,
      creditAccountId: true,
      amountMethod: true,
      description: true,
      debitAccount: { select: REF_SELECT },
      creditAccount: { select: REF_SELECT },
    },
    orderBy: { lineNo: 'asc' },
  },
  _count: { select: { journalEntries: true, cashFlowMappings: true } },
} satisfies Prisma.SampleEntrySelect;

export type TSampleEntryRow = Prisma.SampleEntryGetPayload<{ select: typeof SAMPLE_ENTRY_SELECT }>;

/** QT-02 a: an entry of FIN-13 or a cash flow mapping points to it (Xóa 2b). */
export const isUsedRow = ({ _count }: TSampleEntryRow): boolean =>
  _count.journalEntries > 0 || _count.cashFlowMappings > 0;

export const toMatchFacts = (row: TSampleEntryRow): ISampleEntryMatchFacts => ({
  code: row.code,
  name: row.name,
  keywords: row.keywords,
  voucherTypeId: row.voucherTypeId,
  expenseItemId: row.expenseItemId,
  isSeeded: row.isSeeded,
  status: row.status,
  accountCodes: row.lines.flatMap((line) => [line.debitAccount.code, line.creditAccount.code]),
});

/** The values a line of the log keeps of an entry, before or after a save. */
export const composeSampleEntryValues = (row: {
  code: string;
  name: string;
  voucherTypeId: string | null;
  expenseItemId: string | null;
  description: string | null;
  keywords: string | null;
  lines: readonly {
    lineNo: number;
    debitAccountId: string | null;
    creditAccountId: string | null;
    amountMethod: string | null;
    description: string | null;
  }[];
}) => ({
  code: row.code,
  name: row.name,
  voucherTypeId: row.voucherTypeId,
  expenseItemId: row.expenseItemId,
  description: row.description,
  keywords: row.keywords,
  lines: row.lines.map((line) => ({
    lineNo: line.lineNo,
    debitAccountId: line.debitAccountId,
    creditAccountId: line.creditAccountId,
    amountMethod: line.amountMethod,
    description: line.description,
  })),
});

/** Every field but where the cash lines go, which is read from the mapping of UC 4.19. */
export const toSampleEntryView = (row: TSampleEntryRow): Omit<ISampleEntry, 'cashFlowTargets'> => ({
  id: row.id,
  code: row.code,
  name: row.name,
  voucherType: row.voucherType,
  expenseItem: row.expenseItem,
  description: row.description,
  keywords: row.keywords,
  isSeeded: row.isSeeded,
  isUsed: isUsedRow(row),
  status: row.status,
  lines: row.lines.map((line) => ({
    lineNo: line.lineNo,
    debitAccount: line.debitAccount,
    creditAccount: line.creditAccount,
    amountMethod: line.amountMethod,
    description: line.description,
  })),
  updatedAt: row.updatedAt.toISOString(),
});
