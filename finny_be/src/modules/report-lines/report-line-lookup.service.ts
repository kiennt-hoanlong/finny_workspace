import { EReportTemplate, getReportLineTitle, ICodedRef } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** A line of a statement as another catalogue points to it, named as beside its code. */
export interface IReportLineRef extends ICodedRef {
  isTotal: boolean;
}

const REF_SELECT = {
  id: true,
  code: true,
  name: true,
  isTotal: true,
} satisfies Prisma.ReportLineSelect;

/** The lines of the statements (FIN-02 UC 4.5) for the catalogues that point to one. */
@Injectable()
export class ReportLineLookupService {
  /** The lines of a statement in its order, or those of `ids` alone. */
  async findLines(
    client: Prisma.TransactionClient,
    template: EReportTemplate,
    ids?: readonly string[],
  ): Promise<IReportLineRef[]> {
    if (ids?.length === 0) return [];
    const rows = await client.reportLine.findMany({
      where: { template, ...(ids ? { id: { in: [...ids] } } : {}) },
      orderBy: { sortOrder: 'asc' },
      select: REF_SELECT,
    });
    return rows.map((row) => ({ ...row, name: getReportLineTitle(row.name) }));
  }

  /** The line of a statement with this code; `null` while the statement is not loaded. */
  async findLineId(
    client: Prisma.TransactionClient,
    template: EReportTemplate,
    code: string,
  ): Promise<string | null> {
    const line = await client.reportLine.findUnique({
      where: { template_code: { template, code } },
      select: { id: true },
    });
    return line?.id ?? null;
  }
}
