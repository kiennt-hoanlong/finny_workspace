import { EMPLOYEE_LOOKUP_LIMIT, EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH } from '@finny/shared';
import { EmployeeStatus } from '@prisma/client';
import { IGroup, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { addPriorLeaver } from './support/prior-leavers';
import {
  accountingLookupsSchema,
  bookFilterLookupsSchema,
  employeeLookupsSchema,
} from './support/schemas';

const IP = '203.0.113.131';

/** Voucher types, currencies and report lines survive the reset of the database: ours say so. */
const OWN = 'ZZ';

const isOwn = ({ code }: { code: string }): boolean => code.startsWith(OWN);

const withoutId = <T extends { id: string }>(row: T): Omit<T, 'id'> => {
  const rest: Partial<T> = { ...row };
  delete rest.id;
  return rest as Omit<T, 'id'>;
};

describe('FIN-13 UC 4.2: what the entry form chooses from', () => {
  let app: ITestApp;
  let group: IGroup;

  const get = async (path: string, email: string, companyId?: string) => {
    const session = await openSession(app, email, { ip: IP, companyId });
    return app.api.get(path, { token: session.token });
  };

  const addEmployees = async (
    companyId: string,
    people: readonly { code: string; fullName: string; status?: EmployeeStatus }[],
  ) => {
    const department = await app.prisma.department.create({
      data: { companyId, code: `${OWN}-KT`, name: 'Phòng Kế toán' },
    });
    await app.prisma.employee.createMany({
      data: people.map((person) => ({ companyId, departmentId: department.id, ...person })),
    });
    return { id: department.id, code: department.code, name: department.name };
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.currency.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.reportLine.deleteMany({ where: { code: { startsWith: OWN } } });
    group = await setUpGroup(app);
  });

  afterAll(() => app.close());

  describe('GET /accounting/lookups', () => {
    it('gives the rows in use, by code, of the working company where a catalogue has one', async () => {
      const { mindra, hoanLong, people } = group;
      const { prisma } = app;
      await prisma.voucherType.createMany({
        data: [
          { code: `${OWN}-PT`, name: 'Phiếu thu', retention: 'TEN_YEARS' },
          { code: `${OWN}-PKT`, name: 'Phiếu kế toán', retention: 'TEN_YEARS', isSystem: true },
          { code: `${OWN}-OFF`, name: 'Phiếu cũ', retention: 'TEN_YEARS', status: 'INACTIVE' },
        ],
      });
      // One base currency at a time (FIN-02 QT-52 b): the seeded VND gives way to the suite's own.
      await prisma.currency.update({ where: { code: 'VND' }, data: { isBase: false } });
      await prisma.currency.createMany({
        data: [
          { code: `${OWN}U`, name: 'Đô la Mỹ', decimals: 2 },
          { code: `${OWN}D`, name: 'Đồng Việt Nam', decimals: 0, isBase: true },
          { code: `${OWN}X`, name: 'Tiền cũ', status: 'INACTIVE' },
        ],
      });
      const account = await prisma.account.create({
        data: { code: '111', name: 'Tiền mặt', level: 1, type: 'ASSET', balanceNature: 'DEBIT' },
      });
      const cashSource = {
        kind: 'CASH' as const,
        maxCashBalance: 50_000_000,
        currencyCode: `${OWN}D`,
        accountId: account.id,
        custodianUserId: people.chiefAccountant.id,
      };
      await prisma.cashSource.createMany({
        data: [
          {
            ...cashSource,
            companyId: mindra.id,
            code: 'QUY-02',
            name: 'Quỹ phụ',
            status: 'ACTIVE',
          },
          {
            ...cashSource,
            companyId: mindra.id,
            code: 'QUY-01',
            name: 'Quỹ chính',
            status: 'ACTIVE',
          },
          { ...cashSource, companyId: mindra.id, code: 'QUY-03', name: 'Quỹ chờ duyệt' },
          {
            ...cashSource,
            companyId: mindra.id,
            code: 'QUY-04',
            name: 'Quỹ cũ',
            status: 'INACTIVE',
          },
          {
            ...cashSource,
            companyId: hoanLong.id,
            code: 'QUY-HL',
            name: 'Quỹ HL',
            status: 'ACTIVE',
          },
        ],
      });
      const parent = await prisma.expenseItem.create({
        data: {
          code: 'CP-VP',
          name: 'Chi phí văn phòng',
          nameFold: 'chi phi van phong',
          level: 1,
          nature: 'ADMIN',
          status: 'ACTIVE',
        },
      });
      await prisma.expenseItem.createMany({
        data: [
          {
            code: 'CP-VP-01',
            name: 'Thuê văn phòng',
            nameFold: 'thue van phong',
            parentId: parent.id,
            level: 2,
            nature: 'ADMIN',
            isDeductible: false,
            status: 'ACTIVE',
          },
          { code: 'CP-MOI', name: 'Mới', nameFold: 'moi', level: 1, nature: 'ADMIN' },
          {
            code: 'CP-CU',
            name: 'Cũ',
            nameFold: 'cu',
            level: 1,
            nature: 'ADMIN',
            status: 'INACTIVE',
          },
        ],
      });
      const costTypeId = (
        await prisma.expenseItem.findUniqueOrThrow({ where: { code: 'CP-VP-01' } })
      ).id;
      // FIN-02 4.15 1g: a sub item whose cost type stopped is not offered.
      const stoppedCostType = await prisma.expenseItem.create({
        data: {
          code: 'CP-VP-02',
          name: 'Điện nước',
          nameFold: 'dien nuoc',
          parentId: parent.id,
          level: 2,
          nature: 'ADMIN',
          status: 'INACTIVE',
        },
      });
      const customerPartnerId = (
        await prisma.partner.create({
          data: {
            code: 'KH0001',
            name: 'Công ty An Phát',
            isCustomer: true,
            createdById: people.chiefAccountant.id,
            updatedById: people.chiefAccountant.id,
          },
        })
      ).id;
      await prisma.project.create({
        data: {
          companyId: mindra.id,
          code: 'DA-02',
          name: 'Dự án hai',
          customerPartnerId,
          subItems: {
            create: [
              { code: 'HM-02', name: 'Thi công', nameFold: 'thi cong', costTypeId },
              { code: 'HM-01', name: 'Thiết kế', nameFold: 'thiet ke', costTypeId },
              { code: 'HM-03', name: 'Bỏ', nameFold: 'bo', status: 'INACTIVE', costTypeId },
              {
                code: 'HM-04',
                name: 'Điện',
                nameFold: 'dien',
                costTypeId: stoppedCostType.id,
              },
            ],
          },
        },
      });
      await prisma.project.createMany({
        data: [
          { companyId: mindra.id, code: 'DA-01', name: 'Dự án một', customerPartnerId },
          {
            companyId: mindra.id,
            code: 'DA-03',
            name: 'Dự án đã đóng',
            status: 'CLOSED',
            customerPartnerId,
          },
          // FIN-02 4.15 3d (QT-40 b): an internal project is not offered.
          { companyId: mindra.id, code: 'DA-04', name: 'Dự án nội bộ' },
          {
            companyId: hoanLong.id,
            code: 'DA-HL',
            name: 'Dự án của Hoàn Long',
            customerPartnerId,
          },
        ],
      });

      const reply = await get('/accounting/lookups', people.chiefAccountant.email, mindra.id);

      expect(reply.status).toBe(200);
      const lookups = accountingLookupsSchema.parse(reply.data);
      expect(lookups.documentTypes.filter(isOwn).map(({ code, name }) => ({ code, name }))).toEqual(
        [
          { code: `${OWN}-PKT`, name: 'Phiếu kế toán' },
          { code: `${OWN}-PT`, name: 'Phiếu thu' },
        ],
      );
      expect(lookups.currencies.filter(isOwn)).toEqual([
        { code: `${OWN}D`, name: 'Đồng Việt Nam', decimals: 0, isBase: true },
        { code: `${OWN}U`, name: 'Đô la Mỹ', decimals: 2, isBase: false },
      ]);
      const ledgerAccount = { id: account.id, code: account.code, name: account.name };
      expect(lookups.cashSources.map(withoutId)).toEqual([
        {
          code: 'QUY-01',
          name: 'Quỹ chính',
          kind: 'CASH',
          currencyCode: `${OWN}D`,
          account: ledgerAccount,
        },
        {
          code: 'QUY-02',
          name: 'Quỹ phụ',
          kind: 'CASH',
          currencyCode: `${OWN}D`,
          account: ledgerAccount,
        },
      ]);
      expect(lookups.expenseItems.map(withoutId)).toEqual([
        { code: 'CP-VP', name: 'Chi phí văn phòng', parentId: null, level: 1, isDeductible: true },
        {
          code: 'CP-VP-01',
          name: 'Thuê văn phòng',
          parentId: parent.id,
          level: 2,
          isDeductible: false,
        },
      ]);
      expect(
        lookups.projects.map(({ code, subItems }) => ({
          code,
          subItems: subItems.map((item) => [item.code, item.isDeductible]),
        })),
      ).toEqual([
        { code: 'DA-01', subItems: [] },
        // As their cost type, "Thuê văn phòng".
        {
          code: 'DA-02',
          subItems: [
            ['HM-01', false],
            ['HM-02', false],
          ],
        },
      ]);
    });

    it('gives every line of B03 as an indicator, the totals marked, by code (chốt 6b A6)', async () => {
      const line = (code: string, name: string, sortOrder: number, isTotal = false) => ({
        code: `${OWN}${code}`,
        name,
        sortOrder,
        isTotal,
      });
      await app.prisma.reportLine.createMany({
        data: [
          { template: 'B03', ...line('20', 'Lưu chuyển tiền thuần từ HĐKD', 9920, true) },
          { template: 'B03', ...line('07', 'Tiền chi khác cho hoạt động kinh doanh', 9907) },
          // As FIN-02 loads it: the screens leave the number out.
          { template: 'B03', ...line('02', '2. Tiền chi trả cho người cung cấp', 9902) },
          // Of another statement: not an indicator of cash flow.
          { template: 'B01', ...line('110', 'Tiền và các khoản tương đương tiền', 9910) },
        ],
      });

      const reply = await get('/accounting/lookups', group.people.chiefAccountant.email);

      expect(reply.status).toBe(200);
      const { cashFlowIndicators } = accountingLookupsSchema.parse(reply.data);
      expect(cashFlowIndicators.filter(isOwn).map(withoutId)).toEqual([
        { code: `${OWN}02`, name: 'Tiền chi trả cho người cung cấp', isTotal: false },
        { code: `${OWN}07`, name: 'Tiền chi khác cho hoạt động kinh doanh', isTotal: false },
        { code: `${OWN}20`, name: 'Lưu chuyển tiền thuần từ HĐKD', isTotal: true },
      ]);
    });

    it('refuses whoever has no View on FIN-13 at the working company', async () => {
      const reply = await get('/accounting/lookups', group.people.hrHead.email);

      expect(reply.status).toBe(403);
    });

    it('refuses whoever holds the administrator role (mục 2.1)', async () => {
      const reply = await get('/accounting/lookups', group.people.administrator.email);

      expect(reply.status).toBe(403);
    });
  });

  describe('GET /accounting/lookups/book-filters', () => {
    it('gives the rows out of use too, which say so, and none that never was in use (FIN-13 UC 4.7 bước 4)', async () => {
      const { mindra, hoanLong, people } = group;
      const { prisma } = app;
      await prisma.voucherType.createMany({
        data: [
          { code: `${OWN}-PT`, name: 'Phiếu thu', retention: 'TEN_YEARS' },
          { code: `${OWN}-OFF`, name: 'Phiếu cũ', retention: 'TEN_YEARS', status: 'INACTIVE' },
        ],
      });
      await prisma.department.createMany({
        data: [
          { companyId: mindra.id, code: `${OWN}-KT`, name: 'Phòng Kế toán' },
          { companyId: mindra.id, code: `${OWN}-CU`, name: 'Phòng cũ', status: 'INACTIVE' },
          { companyId: hoanLong.id, code: `${OWN}-HL`, name: 'Phòng của Hoàn Long' },
        ],
      });
      const item = { level: 1, nature: 'ADMIN' as const };
      await prisma.expenseItem.createMany({
        data: [
          { ...item, code: 'CP-VP', name: 'Văn phòng', nameFold: 'van phong', status: 'ACTIVE' },
          { ...item, code: 'CP-CU', name: 'Cũ', nameFold: 'cu', status: 'INACTIVE' },
          { ...item, code: 'CP-MOI', name: 'Mới', nameFold: 'moi' },
        ],
      });
      const { id: customerPartnerId } = await prisma.partner.create({
        data: {
          code: 'KH0001',
          name: 'Công ty An Phát',
          isCustomer: true,
          createdById: people.chiefAccountant.id,
          updatedById: people.chiefAccountant.id,
        },
      });
      const project = { companyId: mindra.id, customerPartnerId };
      await prisma.project.createMany({
        data: [
          { ...project, code: 'DA-01', name: 'Dự án một' },
          { ...project, code: 'DA-03', name: 'Dự án đã đóng', status: 'CLOSED' },
          { companyId: mindra.id, code: 'DA-04', name: 'Dự án nội bộ' },
          { ...project, companyId: hoanLong.id, code: 'DA-HL', name: 'Dự án của Hoàn Long' },
        ],
      });
      const account = await prisma.account.create({
        data: { code: '111', name: 'Tiền mặt', level: 1, type: 'ASSET', balanceNature: 'DEBIT' },
      });
      const cashSource = {
        companyId: mindra.id,
        kind: 'CASH' as const,
        maxCashBalance: 50_000_000,
        currencyCode: 'VND',
        accountId: account.id,
        custodianUserId: people.chiefAccountant.id,
      };
      await prisma.cashSource.createMany({
        data: [
          { ...cashSource, code: 'QUY-01', name: 'Quỹ chính', status: 'ACTIVE' },
          { ...cashSource, code: 'QUY-03', name: 'Quỹ chờ duyệt' },
          { ...cashSource, code: 'QUY-04', name: 'Quỹ cũ', status: 'INACTIVE' },
        ],
      });

      const reply = await get(
        '/accounting/lookups/book-filters',
        people.chiefAccountant.email,
        mindra.id,
      );

      expect(reply.status).toBe(200);
      const filters = bookFilterLookupsSchema.parse(reply.data);
      const read = (rows: readonly { code: string; isInUse: boolean }[]) =>
        rows.map(({ code, isInUse }) => [code, isInUse]);
      expect(read(filters.documentTypes.filter(isOwn))).toEqual([
        [`${OWN}-OFF`, false],
        [`${OWN}-PT`, true],
      ]);
      expect(read(filters.departments.filter(isOwn))).toEqual([
        [`${OWN}-CU`, false],
        [`${OWN}-KT`, true],
      ]);
      expect(read(filters.expenseItems)).toEqual([
        ['CP-CU', false],
        ['CP-VP', true],
      ]);
      expect(read(filters.projects)).toEqual([
        ['DA-01', true],
        ['DA-03', false],
      ]);
      expect(read(filters.cashSources)).toEqual([
        ['QUY-01', true],
        ['QUY-04', false],
      ]);
      // Nobody has made an entry yet.
      expect(filters.authors).toEqual([]);
    });

    it('refuses whoever has no View on FIN-13 at the working company', async () => {
      const reply = await get('/accounting/lookups/book-filters', group.people.hrHead.email);

      expect(reply.status).toBe(403);
    });
  });

  describe('GET /accounting/lookups/employees', () => {
    const search = async (q: string, companyId = group.mindra.id) => {
      const reply = await get(
        `/accounting/lookups/employees?q=${encodeURIComponent(q)}`,
        group.people.chiefAccountant.email,
        companyId,
      );
      expect(reply.status).toBe(200);
      return employeeLookupsSchema.parse(reply.data);
    };

    const codesOf = (rows: readonly { code: string }[]) => rows.map(({ code }) => code);

    beforeEach(async () => {
      await addEmployees(group.hoanLong.id, [{ code: `${OWN}9003`, fullName: 'Lê Thị Ánh' }]);
    });

    it('finds the employees of the working company by code or name, accents and case ignored', async () => {
      const department = await addEmployees(group.mindra.id, [
        { code: `${OWN}9002`, fullName: 'Trần Ánh Dương' },
        { code: `${OWN}9001`, fullName: 'Nguyễn Văn Ánh' },
        { code: `${OWN}9004`, fullName: 'Phạm Minh Châu' },
      ]);

      const byName = await search('ÁNH');

      expect(byName.map(withoutId)).toEqual([
        { code: `${OWN}9001`, name: 'Nguyễn Văn Ánh', department, isResigned: false },
        { code: `${OWN}9002`, name: 'Trần Ánh Dương', department, isResigned: false },
      ]);
      expect(codesOf(await search('zz900'))).toEqual([`${OWN}9001`, `${OWN}9002`, `${OWN}9004`]);
    });

    it('offers a resigned employee only for the whole code or three characters of the name (FIN-01 QT-43.1b)', async () => {
      await addEmployees(group.mindra.id, [
        { code: `${OWN}9001`, fullName: 'Nguyễn Văn Ánh' },
        { code: `${OWN}9002`, fullName: 'Trần Ánh Dương', status: EmployeeStatus.RESIGNED },
      ]);

      expect(codesOf(await search(''))).not.toContain(`${OWN}9002`);
      expect(codesOf(await search('zz900'))).toEqual([`${OWN}9001`]);
      // Two characters of the name: the working one only (the people of the setup match too).
      const byTwo = codesOf(await search('án'));
      expect(byTwo).toContain(`${OWN}9001`);
      expect(byTwo).not.toContain(`${OWN}9002`);

      const byName = await search('ánh');
      expect(byName.map(({ code, isResigned }) => ({ code, isResigned }))).toEqual([
        { code: `${OWN}9001`, isResigned: false },
        { code: `${OWN}9002`, isResigned: true },
      ]);
      expect(codesOf(await search('zz9002'))).toEqual([`${OWN}9002`]);
    });

    it('finds a resigned employee as the others for a filter of the books, or one alone by its id (FIN-13 UC 4.7 bước 4)', async () => {
      const { people, mindra, hoanLong } = group;
      await addEmployees(mindra.id, [
        { code: `${OWN}9001`, fullName: 'Nguyễn Văn Ánh' },
        { code: `${OWN}9002`, fullName: 'Trần Ánh Dương', status: EmployeeStatus.RESIGNED },
      ]);
      const ask = async (query: string) => {
        const path = `/accounting/lookups/employees?${query}`;
        const reply = await get(path, people.chiefAccountant.email, mindra.id);
        expect(reply.status).toBe(200);
        return employeeLookupsSchema.parse(reply.data);
      };
      const idOf = async (companyId: string, code: string): Promise<string> =>
        (await app.prisma.employee.findFirstOrThrow({ where: { companyId, code } })).id;

      expect(codesOf(await ask('q=zz900&includesResigned=true'))).toEqual([
        `${OWN}9001`,
        `${OWN}9002`,
      ]);
      expect(await ask(`id=${await idOf(mindra.id, `${OWN}9002`)}`)).toEqual([
        expect.objectContaining({ code: `${OWN}9002`, isResigned: true }),
      ]);
      expect(await ask(`id=${await idOf(hoanLong.id, `${OWN}9003`)}`)).toEqual([]);
    });

    it('finds a prior leaver by the whole code or the name, never by part of the code (FIN-01 US-09 H60)', async () => {
      await addPriorLeaver(app, group);

      for (const words of ['NV0019', 'lụa']) {
        expect(await search(words)).toEqual([
          expect.objectContaining({ code: 'NV0019', isResigned: true }),
        ]);
      }
      expect(codesOf(await search('NV00'))).not.toContain('NV0019');
    });

    it(`answers ${EMPLOYEE_LOOKUP_LIMIT} at most, the first by code`, async () => {
      const codes = Array.from(
        { length: EMPLOYEE_LOOKUP_LIMIT + 3 },
        (_, index) => `${OWN}8${String(index).padStart(3, '0')}`,
      );
      await addEmployees(
        group.mindra.id,
        [...codes].reverse().map((code) => ({ code, fullName: 'Người Thử' })),
      );

      expect(codesOf(await search('zz8'))).toEqual(codes.slice(0, EMPLOYEE_LOOKUP_LIMIT));
    });

    it('takes % and _ as the characters they are', async () => {
      await addEmployees(group.mindra.id, [{ code: `${OWN}9001`, fullName: 'Nguyễn Văn Ánh' }]);

      expect(await search('%')).toEqual([]);
      expect(await search('zz_001')).toEqual([]);
    });

    it('refuses a search longer than the limit', async () => {
      const reply = await get(
        `/accounting/lookups/employees?q=${'a'.repeat(EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH + 1)}`,
        group.people.chiefAccountant.email,
      );

      expect(reply.status).toBe(400);
    });

    it('needs View on FIN-13, not on the employee records, and refuses the administrator', async () => {
      const { people } = group;

      expect(
        (await get('/accounting/lookups/employees', people.chiefAccountant.email)).status,
      ).toBe(200);
      expect((await get('/accounting/lookups/employees', people.hrHead.email)).status).toBe(403);
      expect((await get('/accounting/lookups/employees', people.administrator.email)).status).toBe(
        403,
      );
    });
  });
});
