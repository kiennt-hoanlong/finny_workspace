import { EAccountPostingBlock, EJournalIssueCode, EManualEntryControl } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { isLockTimeout } from '../src/database/prisma-errors';
import { isAttachmentRequired } from '../src/modules/journal/ledger-catalog.rules';
import { LedgerCatalogService } from '../src/modules/journal/ledger-catalog.service';
import { createCompany, createUser } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

/** Voucher types and currencies survive the reset of the database: the rows of this file say so. */
const OWN = 'ZZ';

const NO_REFERENCES = {
  partnerIds: [],
  employeeIds: [],
  departmentIds: [],
  expenseItemIds: [],
  projectIds: [],
  projectSubItemIds: [],
  cashSourceIds: [],
};

/**
 * FIN-13 D-20: what posting reads of the catalogues of FIN-01, FIN-02 and FIN-03. Run against the
 * real database, where the row locks are.
 */
describe('LedgerCatalogService (e2e)', () => {
  let app: ITestApp;
  let catalog: LedgerCatalogService;
  let company: string;
  let other: string;

  beforeAll(async () => {
    app = await startApp();
    catalog = app.get(LedgerCatalogService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.currency.deleteMany({ where: { code: { startsWith: OWN } } });
    company = (await createCompany(app)).id;
    other = (await createCompany(app)).id;
  });

  afterAll(() => app.close());

  /** The year 2027 of a company, one period a month for its first `months` months. */
  const openYear = async (companyId: string, months: number, preLocked = 0) => {
    const year = await app.prisma.fiscalYear.create({
      data: {
        companyId,
        year: 2027,
        startDate: toDateColumn('2027-01-01'),
        endDate: toDateColumn('2027-12-31'),
      },
    });
    const ids = new Map<number, string>();
    for (let month = 1; month <= months; month += 1) {
      const mm = String(month).padStart(2, '0');
      const lastDay = new Date(Date.UTC(2027, month, 0)).getUTCDate();
      const period = await app.prisma.accountingPeriod.create({
        data: {
          companyId,
          fiscalYearId: year.id,
          number: month,
          startDate: toDateColumn(`2027-${mm}-01`),
          endDate: toDateColumn(`2027-${mm}-${lastDay}`),
          // A period that only fills the first year is locked from the start.
          isPreLocked: month <= preLocked,
          status: month <= preLocked ? 'LOCKED' : 'OPEN',
        },
      });
      ids.set(month, period.id);
    }
    const periodOf = (month: number): string => {
      const id = ids.get(month);
      if (id === undefined) {
        throw new Error(`The year has no period ${month}`);
      }
      return id;
    };
    return { year, periodOf };
  };

  const addAccount = (data: Partial<Prisma.AccountUncheckedCreateInput> & { code: string }) =>
    app.prisma.account.create({
      data: {
        name: `Tài khoản ${data.code}`,
        level: 1,
        type: 'ASSET',
        balanceNature: 'DEBIT',
        ...data,
      },
    });

  describe('findPeriodByDate', () => {
    it('finds the period and the year a day falls in, on its first and its last day', async () => {
      const { year, periodOf } = await openYear(company, 3);
      await openYear(other, 3);

      const first = await catalog.findPeriodByDate(app.prisma, company, '2027-02-01');
      const last = await catalog.findPeriodByDate(app.prisma, company, '2027-02-28');

      expect(first).toEqual({
        issue: null,
        period: {
          id: periodOf(2),
          startDate: '2027-02-01',
          endDate: '2027-02-28',
          isOpen: true,
          fiscalYear: {
            id: year.id,
            year: 2027,
            endDate: '2027-12-31',
            isOpen: true,
            statementsIssuedOn: null,
          },
        },
      });
      expect(last.period?.id).toBe(periodOf(2));
    });

    it('says a period is locked and its year has issued statements', async () => {
      const { year, periodOf } = await openYear(company, 1);
      const user = await createUser(app);
      await app.prisma.accountingPeriod.update({
        where: { id: periodOf(1) },
        data: { status: 'LOCKED', lockedById: user.id, lockedAt: new Date() },
      });
      await app.prisma.fiscalYear.update({
        where: { id: year.id },
        data: { status: 'LOCKED', fsIssuedOn: toDateColumn('2028-03-20') },
      });

      const { period } = await catalog.findPeriodByDate(app.prisma, company, '2027-01-15');

      expect(period?.isOpen).toBe(false);
      expect(period?.fiscalYear).toMatchObject({ isOpen: false, statementsIssuedOn: '2028-03-20' });
    });

    it('finds no period for a day of a year the company has not opened', async () => {
      await openYear(company, 3);
      await app.prisma.company.update({
        where: { id: company },
        data: { firstPeriodStart: toDateColumn('2027-01-01') },
      });

      const lookup = await catalog.findPeriodByDate(app.prisma, company, '2027-04-01');

      expect(lookup).toEqual({ period: null, issue: EJournalIssueCode.PeriodNotFound });
    });

    it('refuses a day before the first period, in a period that only fills the year or in none', async () => {
      await openYear(company, 4, 2);
      await app.prisma.company.update({
        where: { id: company },
        data: { firstPeriodStart: toDateColumn('2027-03-01') },
      });

      const filled = await catalog.findPeriodByDate(app.prisma, company, '2027-02-10');
      const none = await catalog.findPeriodByDate(app.prisma, company, '2026-12-31');
      const firstDay = await catalog.findPeriodByDate(app.prisma, company, '2027-03-01');

      expect(filled).toEqual({ period: null, issue: EJournalIssueCode.PeriodBeforeFirst });
      expect(none).toEqual({ period: null, issue: EJournalIssueCode.PeriodBeforeFirst });
      expect(firstDay.issue).toBeNull();
    });
  });

  describe('lockPeriods', () => {
    it('answers with the periods of the company only, oldest first', async () => {
      const { periodOf } = await openYear(company, 3);
      const foreign = await openYear(other, 1);
      const asked = [periodOf(3), foreign.periodOf(1), periodOf(1)];

      const locked = await app.prisma.$transaction((tx) => catalog.lockPeriods(tx, company, asked));

      expect(locked.map((period) => period.id)).toEqual([periodOf(1), periodOf(3)]);
    });

    it('keeps a period from being locked until the transaction ends', async () => {
      const { periodOf } = await openYear(company, 1);
      const user = await createUser(app);
      const lockPeriod = (client: Prisma.TransactionClient) =>
        client.accountingPeriod.update({
          where: { id: periodOf(1) },
          data: { status: 'LOCKED', lockedById: user.id, lockedAt: new Date() },
        });

      const refusal = await app.prisma.$transaction(async (tx) => {
        await catalog.lockPeriods(tx, company, [periodOf(1)]);
        return app.prisma
          .$transaction(async (rival) => {
            await rival.$executeRaw`SELECT set_config('lock_timeout', '300', true)`;
            await lockPeriod(rival);
          })
          .then(
            () => null,
            (error: unknown) => error,
          );
      });

      expect(isLockTimeout(refusal)).toBe(true);
      await expect(lockPeriod(app.prisma)).resolves.toMatchObject({ status: 'LOCKED' });
    });
  });

  describe('readAccounts', () => {
    it('tells which accounts take a line at the company, and why the others do not', async () => {
      const cash = await addAccount({ code: '111', requiresCashSource: true });
      const dong = await addAccount({ code: '1111', level: 2, parentId: cash.id });
      const receivable = await addAccount({
        code: '131',
        balanceNature: 'BOTH',
        tracksPartner: true,
        manualControlLevel: 'SENSITIVE',
      });
      const stopped = await addAccount({ code: '1388', status: 'INACTIVE' });
      const locked = await addAccount({ code: '2112', postingLocked: true });
      const goods = await addAccount({ code: '156' });
      const foreign = await addAccount({
        code: '1561',
        level: 2,
        parentId: goods.id,
        companyId: other,
      });
      const ids = [cash, dong, receivable, stopped, locked, foreign].map((account) => account.id);

      const accounts = await catalog.readAccounts(app.prisma, company, ids, { lock: false });

      expect([...accounts.keys()].sort()).toEqual(ids.slice(0, 5).sort());
      expect(accounts.get(cash.id)).toMatchObject({
        block: EAccountPostingBlock.NotLeaf,
        substituteCode: '1111',
        parentIds: [],
      });
      expect(accounts.get(dong.id)).toMatchObject({
        code: '1111',
        block: null,
        substituteCode: null,
        parentIds: [cash.id],
      });
      expect(accounts.get(receivable.id)).toMatchObject({
        block: null,
        balanceNature: 'BOTH',
        tracksPartner: true,
        manualControl: EManualEntryControl.Sensitive,
      });
      expect(accounts.get(stopped.id)?.block).toBe(EAccountPostingBlock.Inactive);
      expect(accounts.get(locked.id)?.block).toBe(EAccountPostingBlock.PostingLocked);
    });

    it('counts a child of the company, not the child of another one', async () => {
      const shared = await addAccount({ code: '642' });
      await addAccount({ code: '6427', level: 2, parentId: shared.id, companyId: other });

      const here = await catalog.readAccounts(app.prisma, company, [shared.id], { lock: false });
      const there = await catalog.readAccounts(app.prisma, other, [shared.id], { lock: false });

      expect(here.get(shared.id)?.block).toBeNull();
      expect(there.get(shared.id)).toMatchObject({
        block: EAccountPostingBlock.NotLeaf,
        substituteCode: '6427',
      });
    });

    it('keeps an account from being stopped until the transaction ends', async () => {
      const account = await addAccount({ code: '331' });
      const stop = (client: Prisma.TransactionClient) =>
        client.account.update({ where: { id: account.id }, data: { status: 'INACTIVE' } });

      const refusal = await app.prisma.$transaction(async (tx) => {
        await catalog.readAccounts(tx, company, [account.id], { lock: true });
        return app.prisma
          .$transaction(async (rival) => {
            await rival.$executeRaw`SELECT set_config('lock_timeout', '300', true)`;
            await stop(rival);
          })
          .then(
            () => null,
            (error: unknown) => error,
          );
      });

      expect(isLockTimeout(refusal)).toBe(true);
    });
  });

  describe('readLineReferences', () => {
    /** A department, an employee and a project with one sub-item, all of one company. */
    const addStaffAndProject = async (companyId: string) => {
      const department = await app.prisma.department.create({
        data: { companyId, code: 'KT', name: 'Phòng Kế toán' },
      });
      const employee = await app.prisma.employee.create({
        data: { companyId, departmentId: department.id, code: 'NV001', fullName: 'Trần An' },
      });
      const project = await app.prisma.project.create({
        data: { companyId, code: 'DA01', name: 'Dự án Sông Hồng' },
      });
      const group = await app.prisma.expenseItem.create({
        data: {
          code: `NH-${companyId.slice(0, 8)}`,
          name: `Nhóm dịch vụ ${companyId}`,
          nameFold: `nhom dich vu ${companyId}`,
          level: 1,
          nature: 'ADMIN',
          status: 'ACTIVE',
        },
      });
      const costType = await app.prisma.expenseItem.create({
        data: {
          parentId: group.id,
          code: `DV-${companyId.slice(0, 8)}`,
          name: `Dịch vụ thuê ngoài ${companyId}`,
          nameFold: `dich vu thue ngoai ${companyId}`,
          level: 2,
          nature: 'ADMIN',
          status: 'ACTIVE',
        },
      });
      const subItem = await app.prisma.projectSubItem.create({
        data: {
          projectId: project.id,
          code: 'TK',
          name: 'Thiết kế',
          nameFold: 'thiet ke',
          costTypeId: costType.id,
        },
      });
      return { department, employee, project, subItem };
    };

    it('reads what the lines point to, and leaves out what belongs to another company', async () => {
      const { prisma } = app;
      const user = await createUser(app);
      const partner = await prisma.partner.create({
        data: {
          code: 'KH0001',
          name: 'Công ty An Phát',
          createdById: user.id,
          updatedById: user.id,
        },
      });
      const own = await addStaffAndProject(company);
      const foreign = await addStaffAndProject(other);
      const projectCost = await prisma.expenseItem.create({
        data: {
          code: 'CP-DUAN',
          name: 'Chi phí cho dự án',
          nameFold: 'chi phi cho du an',
          level: 1,
          nature: 'DIRECT_SERVICE',
          isSystem: true,
          status: 'ACTIVE',
        },
      });
      const payroll = await prisma.expenseItem.create({
        data: {
          code: 'LUONG',
          name: 'Lương',
          nameFold: 'luong',
          level: 1,
          nature: 'ADMIN',
          isSystem: true,
          isDeductible: false,
        },
      });
      const account = await addAccount({ code: '1111' });
      const currency = await prisma.currency.create({
        data: { code: `${OWN}D`, name: 'Đồng Việt Nam', decimals: 0 },
      });
      const cashSource = await prisma.cashSource.create({
        data: {
          companyId: company,
          code: 'TM01',
          name: 'Quỹ tiền mặt',
          kind: 'CASH',
          maxCashBalance: 50_000_000,
          currencyCode: currency.code,
          accountId: account.id,
          custodianUserId: user.id,
          status: 'ACTIVE',
        },
      });

      const references = await catalog.readLineReferences(prisma, company, {
        partnerIds: [partner.id],
        employeeIds: [own.employee.id, foreign.employee.id],
        departmentIds: [own.department.id, foreign.department.id],
        expenseItemIds: [projectCost.id, payroll.id],
        projectIds: [own.project.id, foreign.project.id],
        projectSubItemIds: [own.subItem.id, foreign.subItem.id],
        cashSourceIds: [cashSource.id],
      });

      expect(references.partners.get(partner.id)).toEqual({
        id: partner.id,
        code: 'KH0001',
        status: 'ACTIVE',
      });
      expect([...references.employees.keys()]).toEqual([own.employee.id]);
      expect([...references.departments.keys()]).toEqual([own.department.id]);
      expect(references.expenseItems.get(projectCost.id)).toMatchObject({
        status: 'ACTIVE',
        isDeductible: true,
        isProjectCost: true,
        isPayrollItem: false,
      });
      expect(references.expenseItems.get(payroll.id)).toMatchObject({
        status: 'NOT_ACTIVATED',
        isDeductible: false,
        isProjectCost: false,
        isPayrollItem: true,
      });
      expect([...references.projects.values()]).toEqual([
        { id: own.project.id, code: 'DA01', status: 'IN_PROGRESS', customerPartnerId: null },
      ]);
      expect([...references.projectSubItems.values()]).toEqual([
        {
          id: own.subItem.id,
          projectId: own.project.id,
          code: 'TK',
          status: 'ACTIVE',
          costTypeStatus: 'ACTIVE',
          isDeductible: true,
        },
      ]);
      expect(references.cashSources.get(cashSource.id)).toEqual({
        id: cashSource.id,
        code: 'TM01',
        accountId: account.id,
        currencyCode: currency.code,
        status: 'ACTIVE',
      });
    });

    it('answers with empty maps when the lines point to nothing', async () => {
      const references = await catalog.readLineReferences(app.prisma, company, NO_REFERENCES);

      expect(
        Object.values(references).every((map: ReadonlyMap<string, unknown>) => map.size === 0),
      ).toBe(true);
    });
  });

  describe('findVoucherType', () => {
    it('lets the attachment rule of the company win over the shared one', async () => {
      const type = await app.prisma.voucherType.create({
        data: {
          code: `${OWN}-PC`,
          name: 'Phiếu chi',
          retention: 'TEN_YEARS',
          attachmentRules: {
            create: [
              { companyId: null, attachmentRequired: true },
              { companyId: other, attachmentRequired: false },
            ],
          },
        },
      });

      const here = await catalog.findVoucherType(app.prisma, company, type.id);
      const there = await catalog.findVoucherType(app.prisma, other, type.id);

      expect(here).toMatchObject({
        id: type.id,
        code: `${OWN}-PC`,
        name: 'Phiếu chi',
        isActive: true,
      });
      expect(isAttachmentRequired(here?.attachmentRules ?? [], '2027-01-05')).toBe(true);
      expect(isAttachmentRequired(there?.attachmentRules ?? [], '2027-01-05')).toBe(false);
    });

    it('asks for no file when the type has no rule, and finds no type that does not exist', async () => {
      const type = await app.prisma.voucherType.create({
        data: {
          code: `${OWN}-PKT`,
          name: 'Phiếu kế toán',
          retention: 'TEN_YEARS',
          status: 'INACTIVE',
        },
      });

      const found = await catalog.findVoucherType(app.prisma, company, type.id);
      const missing = await catalog.findVoucherType(app.prisma, company, 'no-such-type');

      expect(found).toMatchObject({ isActive: false, attachmentRules: [] });
      expect(missing).toBeNull();
    });
  });

  describe('resolveNumberingRules', () => {
    /** Two types: one with the rules of the company, one with only its suggestion. */
    const setUpRules = async () => {
      const { year } = await openYear(company, 1);
      const [ruled, suggested] = await Promise.all([
        app.prisma.voucherType.create({
          data: { code: `${OWN}-PT`, name: 'Phiếu thu', retention: 'TEN_YEARS' },
        }),
        app.prisma.voucherType.create({
          data: {
            code: `${OWN}-PC`,
            name: 'Phiếu chi',
            retention: 'TEN_YEARS',
            defaultPrefix: 'PC',
            defaultResetCycle: 'MONTHLY',
          },
        }),
      ]);
      const rule = (
        companyId: string,
        voucherTypeId: string | null,
        data: Partial<Prisma.NumberingRuleUncheckedCreateInput> & { effectiveFrom: string },
      ) =>
        app.prisma.numberingRule.create({
          data: {
            prefix: 'PT',
            pattern: '{PREFIX}-{YYYY}-{SEQ}',
            seqLength: 5,
            resetCycle: 'YEARLY',
            ...data,
            companyId,
            voucherTypeId,
            effectiveFrom: toDateColumn(data.effectiveFrom),
          },
        });
      const first = await rule(company, ruled.id, { effectiveFrom: '2027-03-01', startNumber: 50 });
      const later = await rule(company, ruled.id, { effectiveFrom: '2028-01-01', prefix: 'THU' });
      const entries = await rule(company, null, { effectiveFrom: '2027-01-01', prefix: 'NK' });
      // Another company's rules are not this one's.
      await rule(other, ruled.id, { effectiveFrom: '2027-01-01', prefix: 'XX' });
      await rule(other, suggested.id, { effectiveFrom: '2027-01-01', prefix: 'XX' });
      return { year, ruled, suggested, first, later, entries };
    };

    it('answers how each thing asked for is numbered on its day', async () => {
      const { year, ruled, suggested, first, later, entries } = await setUpRules();

      const answers = await catalog.resolveNumberingRules(
        app.prisma,
        company,
        [
          { voucherTypeId: null, date: '2027-01-12' },
          { voucherTypeId: ruled.id, date: '2027-02-28' },
          { voucherTypeId: ruled.id, date: '2027-03-01' },
          { voucherTypeId: ruled.id, date: '2028-02-01' },
          { voucherTypeId: suggested.id, date: '2027-01-12' },
          { voucherTypeId: suggested.id, date: '2026-12-31' },
          { voucherTypeId: 'no-such-type', date: '2027-01-12' },
        ],
        { lock: false },
      );

      const fiscalYear = {
        id: year.id,
        year: 2027,
        startDate: '2027-01-01',
        endDate: '2027-12-31',
      };
      expect(answers).toMatchObject([
        { rule: { id: entries.id, prefix: 'NK' }, fiscalYear, voucherTypeName: null },
        // Before the first rule of the type the system gives no number (D-05).
        { rule: null, fiscalYear, voucherTypeName: 'Phiếu thu' },
        { rule: { id: first.id }, fiscalYear, voucherTypeName: 'Phiếu thu' },
        // The company has no fiscal year 2028 yet.
        { rule: { id: later.id, isFirst: false }, fiscalYear: null, voucherTypeName: 'Phiếu thu' },
        {
          rule: {
            id: null,
            prefix: 'PC',
            pattern: '{PREFIX}{YY}{MM}/{SEQ}',
            resetCycle: 'MONTHLY',
          },
          fiscalYear,
          voucherTypeName: 'Phiếu chi',
        },
        // Caught up from before Finny (QT-10 k).
        { rule: null, fiscalYear: null, voucherTypeName: 'Phiếu chi' },
        { rule: null, fiscalYear, voucherTypeName: null },
      ]);
      expect(answers[2]?.rule).toEqual({
        id: first.id,
        prefix: 'PT',
        pattern: '{PREFIX}-{YYYY}-{SEQ}',
        seqLength: 5,
        resetCycle: 'YEARLY',
        startNumber: 50,
        effectiveFrom: '2027-03-01',
        isFirst: true,
        isLocked: false,
      });
    });

    it('keeps the rules from being changed until the transaction ends, and marks one used', async () => {
      const { ruled, first, later } = await setUpRules();
      const editRule = (client: Prisma.TransactionClient, id: string) =>
        client.numberingRule.update({ where: { id }, data: { prefix: 'NEW' } });
      const asks = [{ voucherTypeId: ruled.id, date: '2027-04-01' }];
      const usedAt = new Date('2027-04-01T03:00:00.000Z');

      const refusal = await app.prisma.$transaction(async (tx) => {
        await catalog.resolveNumberingRules(tx, company, asks, { lock: true });
        await catalog.markNumberingRuleUsed(tx, first.id, usedAt);
        await catalog.markNumberingRuleUsed(tx, first.id, new Date());
        return app.prisma
          .$transaction(async (rival) => {
            await rival.$executeRaw`SELECT set_config('lock_timeout', '300', true)`;
            await editRule(rival, later.id);
          })
          .then(
            () => null,
            (error: unknown) => error,
          );
      });

      expect(isLockTimeout(refusal)).toBe(true);
      await expect(editRule(app.prisma, later.id)).resolves.toMatchObject({ prefix: 'NEW' });
      const [answer] = await catalog.resolveNumberingRules(app.prisma, company, asks, {
        lock: false,
      });
      expect(answer?.rule).toMatchObject({ id: first.id, isLocked: true });
      const marked = await app.prisma.numberingRule.findUniqueOrThrow({ where: { id: first.id } });
      expect(marked.lockedAt).toEqual(usedAt);
    });
  });

  describe('findPeriodMonth', () => {
    it('names the month of a period of the company, and none of another one', async () => {
      const { periodOf } = await openYear(company, 2);

      await expect(catalog.findPeriodMonth(app.prisma, company, periodOf(2))).resolves.toBe(
        '2027-02',
      );
      await expect(catalog.findPeriodMonth(app.prisma, other, periodOf(2))).resolves.toBeNull();
    });
  });
});
