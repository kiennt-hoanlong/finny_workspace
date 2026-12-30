import { EPayrollImportColumn } from '@finny/shared';
import writeXlsxFile, { Cell } from 'write-excel-file/node';
import { headerCell } from './workbook-cells';

/** A column of the template (Bảng 4.16a). */
export interface IPayrollTemplateColumn {
  column: EPayrollImportColumn;
  /** The name the file is read by. The template adds `*` to it when the cell is required. */
  header: string;
  /** Its name in the template given before v0.4.0: a file made from that one is still read. */
  oldHeader?: string;
  isRequired?: boolean;
}

/** Bảng 4.16a, in its order. The file is in Vietnamese whatever language the screen is in. */
export const PAYROLL_TEMPLATE_COLUMNS: readonly IPayrollTemplateColumn[] = [
  { column: EPayrollImportColumn.EmployeeCode, header: 'Mã nhân viên', isRequired: true },
  { column: EPayrollImportColumn.SalaryMonth, header: 'Tháng lương', isRequired: true },
  { column: EPayrollImportColumn.Salary, header: 'Lương', isRequired: true },
  { column: EPayrollImportColumn.Allowance, header: 'Phụ cấp' },
  { column: EPayrollImportColumn.EmployeeSocialInsurance, header: 'BHXH nhân viên' },
  { column: EPayrollImportColumn.EmployeeHealthInsurance, header: 'BHYT nhân viên' },
  { column: EPayrollImportColumn.EmployeeUnemploymentInsurance, header: 'BHTN nhân viên' },
  {
    column: EPayrollImportColumn.PersonalIncomeTax,
    header: 'Thuế thu nhập cá nhân',
    oldHeader: 'Thuế TNCN',
  },
  { column: EPayrollImportColumn.NetPay, header: 'Thực lĩnh', isRequired: true },
  { column: EPayrollImportColumn.ExpenseAccount, header: 'Tài khoản chi phí', isRequired: true },
  {
    column: EPayrollImportColumn.CompanySocialInsurance,
    header: 'BHXH pháp nhân',
    oldHeader: 'BHXH công ty',
  },
  {
    column: EPayrollImportColumn.CompanyHealthInsurance,
    header: 'BHYT pháp nhân',
    oldHeader: 'BHYT công ty',
  },
  {
    column: EPayrollImportColumn.CompanyUnemploymentInsurance,
    header: 'BHTN pháp nhân',
    oldHeader: 'BHTN công ty',
  },
  { column: EPayrollImportColumn.UnionFee, header: 'Kinh phí công đoàn' },
  { column: EPayrollImportColumn.AdvanceDeduction, header: 'Tạm ứng trừ lương' },
  { column: EPayrollImportColumn.OtherDeduction, header: 'Khoản trừ khác' },
  { column: EPayrollImportColumn.Department, header: 'Phòng ban' },
];

export const PAYROLL_TEMPLATE_FILE_NAME = 'mau-luong-nhap-bu.xlsx';
const SHEET_NAME = 'Lương nhập bù';
const COLUMN_WIDTH = 20;

/** The template: one sheet that holds the headers and no row, so that nothing of it is imported. */
export const composePayrollTemplate = (): Promise<Buffer> => {
  const headers = PAYROLL_TEMPLATE_COLUMNS.map(({ header, isRequired = false }): Cell =>
    headerCell(isRequired ? `${header}*` : header),
  );
  return writeXlsxFile([
    {
      sheet: SHEET_NAME,
      columns: headers.map(() => ({ width: COLUMN_WIDTH })),
      data: [headers],
    },
  ]).toBuffer();
};
