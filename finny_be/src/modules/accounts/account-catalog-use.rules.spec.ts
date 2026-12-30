import {
  EAccountCatalogue,
  EApiErrorCode,
  ECatalogStatus,
  EEntryLineRole,
  EExpenseItemStatus,
} from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';
import { findCatalogueUses, findDefaultAccountUse } from './account-catalog-use.rules';

const { Active, Inactive } = ECatalogStatus;
const HL = 'company-hl';
const CX = 'company-cx';

describe('findCatalogueUses (UC 4.2 nhánh 1c, BA-Q-094)', () => {
  const entry = <TStatus>(code: string, status: TStatus) => ({ code, name: `Tên ${code}`, status });
  const named = (code: string) => ({ code, name: `Tên ${code}` });
  const source = (code: string, companyId: string, status: CashSourceStatus) => ({
    ...entry(code, status),
    companyId,
    hasPendingReactivation: false,
  });
  const nothing = { expenseItems: [], sampleEntries: [], cashSources: [] };

  it('H87 gives every kind at once: expense items, sample entries, cash sources', () => {
    expect(
      findCatalogueUses(
        {
          cashSources: [source('VCB-HL', HL, CashSourceStatus.ACTIVE)],
          sampleEntries: [entry('NV104', Active), entry('NV105', Active)],
          expenseItems: [entry('VP-THUE', EExpenseItemStatus.Active)],
        },
        new Set([HL]),
      ),
    ).toEqual([
      { code: EAccountCatalogue.ExpenseItem, count: 1, entries: [named('VP-THUE')] },
      { code: EAccountCatalogue.SampleEntry, count: 2, entries: [named('NV104'), named('NV105')] },
      { code: EAccountCatalogue.CashSource, count: 1, entries: [named('VCB-HL')] },
    ]);
  });

  it('R97 counts a cash source of a company the viewer does not see, without its name', () => {
    const cashSources = [
      source('VCB-CX', CX, CashSourceStatus.ACTIVE),
      source('VCB-HL', HL, CashSourceStatus.ACTIVE),
    ];

    expect(findCatalogueUses({ ...nothing, cashSources }, new Set([HL]))).toEqual([
      { code: EAccountCatalogue.CashSource, count: 2, entries: [named('VCB-HL')] },
    ]);
  });

  it('H20, E23 finds nothing in entries out of use or waiting', () => {
    expect(
      findCatalogueUses(
        {
          expenseItems: [
            entry('VP-CU', EExpenseItemStatus.Inactive),
            entry('VP-DIEN', EExpenseItemStatus.NotActivated),
          ],
          sampleEntries: [entry('NV062', Inactive)],
          cashSources: [
            source('TM-HL', HL, CashSourceStatus.INACTIVE),
            source('VCB9-HL', HL, CashSourceStatus.PENDING),
          ],
        },
        new Set([HL]),
      ),
    ).toEqual([]);
  });
});

describe('findDefaultAccountUse (UC 4.2 nhánh 1c)', () => {
  const row = (overrides = {}) => ({
    companyId: null as string | null,
    voucherTypeName: 'Phiếu chi' as string | null,
    lineRole: EEntryLineRole.Cash,
    status: Active,
    ...overrides,
  });

  it('H20 names the active rows as voucher type and line role', () => {
    expect(
      findDefaultAccountUse('1111', [row(), row({ voucherTypeName: null })], new Set([HL])),
    ).toEqual({
      code: EApiErrorCode.AccountUsedByDefaultAccount,
      mentions: ['1111', 'Phiếu chi|CASH', '|CASH'],
    });
  });

  it('E23 lets an account only stopped rows use be stopped', () => {
    expect(findDefaultAccountUse('1111', [row({ status: Inactive })], new Set())).toBeNull();
  });

  it('E24 only counts the rows when one is of a company the viewer cannot see', () => {
    expect(
      findDefaultAccountUse('331', [row({ companyId: CX }), row({ companyId: HL })], new Set([HL])),
    ).toEqual({ code: EApiErrorCode.AccountUsedByDefaultAccount, mentions: ['331', '2'] });
  });
});
