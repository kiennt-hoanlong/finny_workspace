import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPayrollImportColumn,
  EPermissionAction,
  IPayrollImportErrorRow,
  IPayrollImportErrorRows,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { UploadedFilesService } from '../../storage/uploaded-files.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { IExcelFile } from './excel-response';
import { JournalAccessService } from './journal-access.service';
import { toPlainCell } from './payroll-import-cells';
import { IPayrollSheetRow } from './payroll-import-file.rules';
import { PayrollImportFileService } from './payroll-import-file.service';
import { IPayrollImportRequest } from './payroll-import-reads.service';
import { mapAmountColumns } from './payroll-import-row.rules';
import { payrollImportErrors } from './payroll-import.errors';
import { PAYROLL_SKIPPED_ROWS, readSkippedRows, toSalaryMonth } from './payroll-import.view';

const FILE_SELECT = {
  salaryMonth: true,
  storedFile: { select: { id: true, fileName: true } },
  rows: PAYROLL_SKIPPED_ROWS,
  skippedRows: true,
} satisfies Prisma.PayrollImportSelect;

type TImportFile = Prisma.PayrollImportGetPayload<{ select: typeof FILE_SELECT }>;

const readCells = ({ cellOf }: IPayrollSheetRow): IPayrollImportErrorRow['cells'] => {
  const read = (column: EPayrollImportColumn) => toPlainCell(cellOf(column));
  return {
    employeeCode: read(EPayrollImportColumn.EmployeeCode),
    salaryMonth: read(EPayrollImportColumn.SalaryMonth),
    ...mapAmountColumns(read),
    expenseAccount: read(EPayrollImportColumn.ExpenseAccount),
    department: read(EPayrollImportColumn.Department),
  };
};

/**
 * Routes 8.5 and 8.10: the file of an import as uploaded, and its rows that were left out. Both hold
 * what people are paid: only whoever may import or post opens them, amounts and all, and each time
 * is logged (QT-59, QT-82 i).
 */
@Injectable()
export class PayrollImportDownloadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly files: UploadedFilesService,
    private readonly sheets: PayrollImportFileService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** Route 8.5. */
  async openFile(request: IPayrollImportRequest, id: string): Promise<IExcelFile> {
    const row = await this.readImport(request, id);
    const { bytes, fileName } = await this.files.read(row.storedFile.id);
    await this.logDownload(request, id, row, {});
    return { fileName, bytes };
  }

  /** Route 8.10 ("Tải tệp lỗi"): read again from the file, which is kept as it was sent. */
  async readErrorRows(
    request: IPayrollImportRequest,
    id: string,
  ): Promise<IPayrollImportErrorRows> {
    const row = await this.readImport(request, id);
    const { storedFile } = row;
    const sheetRows = await this.sheets.readKept(storedFile.id);
    const byLine = new Map(sheetRows.map((sheetRow) => [sheetRow.lineNo, sheetRow]));
    const rows = readSkippedRows(row).flatMap(({ lineNo, reasons }) => {
      const sheetRow = byLine.get(lineNo);
      return sheetRow === undefined ? [] : [{ lineNo, cells: readCells(sheetRow), reasons }];
    });
    await this.logDownload(request, id, row, { skippedRowCount: rows.length });
    return { fileName: storedFile.fileName, rows };
  }

  private async readImport(
    { user, audit, path }: IPayrollImportRequest,
    id: string,
  ): Promise<TImportFile> {
    const companyId = workingCompanyOf(user);
    await this.access.assertAnyCell(
      await this.access.read(user.id, companyId),
      [EPermissionAction.Create, EPermissionAction.Post],
      audit,
      path,
    );
    const row = await this.prisma.payrollImport.findFirst({
      where: { id, companyId },
      select: FILE_SELECT,
    });
    if (row === null) {
      throw payrollImportErrors.notFound();
    }
    return row;
  }

  private async logDownload(
    { user, audit }: IPayrollImportRequest,
    id: string,
    { salaryMonth, storedFile }: TImportFile,
    details: { skippedRowCount?: number },
  ): Promise<void> {
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Export,
        objectType: EAuditObjectType.PayrollImport,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId: workingCompanyOf(user),
        after: {
          salaryMonth: toSalaryMonth(salaryMonth),
          fileName: storedFile.fileName,
          ...details,
        },
      }),
    );
  }
}
