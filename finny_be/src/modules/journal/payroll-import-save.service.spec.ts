import { TPayrollColumnTotals } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { TPayrollAccounts } from './payroll-import-entry.rules';
import { PayrollImportPaidService } from './payroll-import-paid.service';
import { IPayrollTakenRow } from './payroll-import-row.rules';
import { IPayrollImportPlan, PayrollImportSaveService } from './payroll-import-save.service';

const AMOUNTS: TPayrollColumnTotals = {
  salary: 10_000_000,
  allowance: 0,
  employeeSocialInsurance: 0,
  employeeHealthInsurance: 0,
  employeeUnemploymentInsurance: 0,
  personalIncomeTax: 0,
  netPay: 10_000_000,
  companySocialInsurance: 0,
  companyHealthInsurance: 0,
  companyUnemploymentInsurance: 0,
  unionFee: 0,
  advanceDeduction: 0,
  otherDeduction: 0,
};

const accountOf = (code: string) => ({
  id: `tk-${code}`,
  code,
  requiresEmployee: false,
  tracksPartner: false,
});
const ACCOUNTS: TPayrollAccounts = {
  payableAccountId: accountOf('3341'),
  socialInsuranceAccountId: accountOf('3383'),
  healthInsuranceAccountId: accountOf('3384'),
  unemploymentInsuranceAccountId: accountOf('3386'),
  unionFeeAccountId: accountOf('3382'),
  incomeTaxAccountId: accountOf('3335'),
  advanceAccountId: accountOf('141'),
  otherReceivableAccountId: accountOf('1388'),
};

const JULY: IPostingPeriod = {
  id: 'ky-07',
  startDate: '2025-07-01',
  endDate: '2025-07-31',
  isOpen: true,
  fiscalYear: {
    id: 'nam-2025',
    year: 2025,
    endDate: '2025-12-31',
    isOpen: true,
    statementsIssuedOn: null,
  },
};

const rowOf = (employeeId: string, index: number): IPayrollTakenRow => ({
  lineNo: index + 2,
  employee: { id: employeeId, code: employeeId.toUpperCase() },
  expenseAccount: { id: 'tk-6421', code: '6421', requiresDepartment: false },
  departmentId: null,
  mark: null,
  amounts: AMOUNTS,
});

describe('PayrollImportSaveService (UC 4.16)', () => {
  const createEntries = jest.fn<Promise<void>, [Prisma.JournalEntryCreateManyArgs]>();
  const tx = {
    storedFile: { update: jest.fn() },
    payrollImport: { create: jest.fn().mockResolvedValue({ id: 'lan-nhap' }) },
    expenseItem: { findUnique: jest.fn().mockResolvedValue({ id: 'luong' }) },
    voucherType: { findUnique: jest.fn().mockResolvedValue({ id: 'pkt' }) },
    journalEntry: { createMany: createEntries },
    journalEntryLine: { createMany: jest.fn() },
    payrollImportRow: { createMany: jest.fn() },
    payrollImportMark: { createMany: jest.fn() },
  };
  const service = new PayrollImportSaveService(
    { lockPeriods: jest.fn().mockResolvedValue([JULY]) } as unknown as LedgerCatalogService,
    { find: jest.fn().mockResolvedValue(new Map()) } as unknown as PayrollImportPaidService,
  );

  /** The employees in the order their drafts are written, for a file that names them as given. */
  const writtenFor = async (...employeeIds: string[]): Promise<unknown[]> => {
    createEntries.mockClear();
    const plan: IPayrollImportPlan = {
      salaryMonth: '2025-07',
      periodId: JULY.id,
      accounts: ACCOUNTS,
      content: {
        rowCount: employeeIds.length,
        taken: employeeIds.map(rowOf),
        skipped: [],
        columnTotals: AMOUNTS,
      },
      file: { id: 'tep', fileName: 'luong-07-2025.xlsx' },
      requestKey: null,
    };
    const actor = { companyId: 'mdr', actorId: 'kt', at: new Date('2027-01-12T02:15:30.000Z') };
    await service.save(tx as unknown as Prisma.TransactionClient, actor, plan);
    return createEntries.mock.calls.flatMap(([{ data }]) =>
      [data].flat().map(({ payrollEmployeeId }) => payrollEmployeeId),
    );
  };

  it('writes the drafts in one order whatever that of the file: two imports never wait in turn', async () => {
    const inOrder = ['nv-a', 'nv-b', 'nv-c'];

    expect(await writtenFor('nv-c', 'nv-a', 'nv-b')).toEqual(inOrder);
    expect(await writtenFor('nv-b', 'nv-c', 'nv-a')).toEqual(inOrder);
  });
});
