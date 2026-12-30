import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../../database/date-column';
import { IEntryImportDraft, IEntryImportKeptMark } from './entry-import-draft.rules';

/** The entry the lines are written to, and the import they came with. */
export interface IImportLineTarget {
  journalEntryId: string;
  companyId: string;
  postingDate: string;
  entryImportId: string;
}

export interface IImportLineRows {
  lines: Prisma.JournalEntryLineCreateManyInput[];
  marks: Prisma.EntryImportMarkCreateManyInput[];
}

export const toMarkRow = (
  { code, params }: IEntryImportKeptMark,
  {
    journalEntryId,
    lineId,
    rowNo,
  }: { journalEntryId: string; lineId: string | null; rowNo: number },
): Prisma.EntryImportMarkCreateManyInput => ({
  journalEntryId,
  lineId,
  rowNo,
  code,
  params: { ...params },
});

/** The rows of the tables for lines made from a file. Their marks name them, so their ids come first. */
export const toImportLineRows = (
  lines: IEntryImportDraft['lines'],
  { journalEntryId, companyId, postingDate, entryImportId }: IImportLineTarget,
): IImportLineRows => {
  const placed = lines.map((line) => ({ ...line, id: randomUUID() }));
  return {
    lines: placed.map(({ id, columns: { dueDate, ...columns }, contraAccountText }) => ({
      ...columns,
      id,
      journalEntryId,
      companyId,
      postingDate: toDateColumn(postingDate),
      dueDate: dueDate === null ? null : toDateColumn(dueDate),
      contraAccountText,
      entryImportId,
    })),
    marks: placed.flatMap(({ id, columns, marks }) =>
      marks.map((mark) =>
        toMarkRow(mark, { journalEntryId, lineId: id, rowNo: columns.entryImportRow }),
      ),
    ),
  };
};
