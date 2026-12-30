import { EJournalEntryStatus, TPayrollImportParams } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { IPayrollLineMark } from './payroll-import-mark.rules';

/** The JSON column, as the import wrote it. */
const paramsSchema: z.ZodType<TPayrollImportParams> = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null(), z.array(z.string())]),
);

/** What the file left undone on the drafts of an import (UC 4.16, 2j and 2k). */
@Injectable()
export class PayrollImportMarksService {
  /** Of the entries that are drafts now, by row of the file, then by line of the draft. */
  async read(
    db: Prisma.TransactionClient,
    companyId: string,
    payrollImportId: string,
  ): Promise<IPayrollLineMark[]> {
    const marks = await db.payrollImportMark.findMany({
      where: { journalEntry: { companyId, payrollImportId, status: EJournalEntryStatus.Draft } },
      orderBy: [
        { journalEntry: { payrollImportRow: { lineNo: 'asc' } } },
        { line: { lineNo: 'asc' } },
      ],
      select: {
        journalEntryId: true,
        code: true,
        params: true,
        dismissedAt: true,
        journalEntry: {
          select: { payrollImportRow: { select: { lineNo: true, employeeCode: true } } },
        },
        line: {
          select: {
            lineNo: true,
            departmentId: true,
            account: { select: { requiresDepartment: true } },
          },
        },
      },
    });
    return marks.flatMap(({ journalEntryId, journalEntry, dismissedAt, params, line, code }) => {
      const { payrollImportRow: row } = journalEntry;
      const { account, ...rest } = line;
      return row === null
        ? []
        : [
            {
              entryId: journalEntryId,
              row,
              code,
              params: paramsSchema.parse(params),
              isDismissed: dismissedAt !== null,
              line: { ...rest, requiresDepartment: account.requiresDepartment },
            },
          ];
    });
  }
}
