import {
  EDefaultAccountScope,
  EEntryLineRole,
  EEntrySide,
  SYSTEM_VOUCHER_TYPE_CODE,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { IGroup, registerAt, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const IP = '203.0.113.124';
const OWN = 'E2EVER';

interface ISession {
  token: string;
  companyId: string;
}

/** One record, and two saves of it. */
interface ISubject {
  path: string;
  first: object;
  second: object;
}

const idSchema = z.looseObject({ id: z.uuid() });

describe('Catalogues changed since they were read (e2e, FIN-02 2.3 dòng 6)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt1: ISession;
  let ktt2: ISession;

  const send = (session: ISession, method: 'post' | 'patch', path: string, body?: object) =>
    app.api[method](path, { ...session, ip: IP, body });
  const added = async (path: string, body: object): Promise<string> => {
    const reply = await send(ktt1, 'post', path, body);
    if (reply.status !== 201) throw new Error(`${path}: ${JSON.stringify(reply.body)}`);
    return idSchema.parse(reply.data).id;
  };
  const newcomer = async (name: string): Promise<ISession> => {
    const { accessToken, companyId } = await registerAt(
      app,
      group.hoanLong,
      [CompanyRole.CHIEF_ACCOUNTANT],
      { name },
    );
    return { token: accessToken, companyId };
  };

  const project = { code: 'DA-01', name: 'Dự án', customerPartnerId: null, managerUserId: null };
  const voucherType = {
    code: `${OWN}1`,
    name: 'Phiếu',
    defaultPrefix: 'PV',
    moduleCode: null,
    tt99FormNo: null,
    isCustomForm: false,
    retention: 'TEN_YEARS',
    isDirectPosting: false,
    defaultResetCycle: 'YEARLY',
    suggestedPattern: null,
    suggestedSeqLength: null,
  };

  const subjects: Record<string, () => Promise<ISubject>> = {
    'Dự án': async () => ({
      path: `/projects/${await added('/projects', { ...project, startDate: null, endDate: null })}`,
      first: { ...project, startDate: null, endDate: null, name: 'Một' },
      second: { ...project, startDate: null, endDate: null, name: 'Hai' },
    }),
    'Hạng mục con': async () => {
      const item = (code: string, over: object = {}) =>
        app.prisma.expenseItem.create({
          data: {
            code: `${OWN}${code}`,
            name: code,
            nameFold: code.toLowerCase(),
            level: 1,
            nature: 'DIRECT_SERVICE',
            costElement: 'DIRECT_LABOR',
            status: 'ACTIVE',
            ...over,
          },
        });
      const parent = await item('CHA');
      const costType = await item('CON', { parentId: parent.id, level: 2 });
      const { id: userId } = group.people.chiefAccountant;
      const customer = await app.prisma.partner.create({
        data: {
          code: `${OWN}KH`,
          name: 'Khách hàng',
          isCustomer: true,
          createdById: userId,
          updatedById: userId,
        },
      });
      const projectId = await added('/projects', {
        ...project,
        customerPartnerId: customer.id,
        startDate: null,
        endDate: null,
      });
      const body = { code: 'HM-01', name: 'Hạng mục', costTypeId: costType.id };
      const path = `/projects/${projectId}/sub-items`;
      return {
        path: `${path}/${await added(path, body)}`,
        first: { ...body, name: 'Một' },
        second: { ...body, name: 'Hai' },
      };
    },
    'Loại chứng từ': async () => ({
      path: `/voucher-types/${await added('/voucher-types', voucherType)}`,
      first: { ...voucherType, name: 'Một' },
      second: { ...voucherType, name: 'Hai' },
    }),
    'Quy định đính kèm': async () => {
      const path = `/voucher-types/${await added('/voucher-types', voucherType)}/attachment-rules`;
      const body = { attachmentRequired: true, note: null };
      return {
        path: `${path}/${await added(path, { ...body, companyId: group.hoanLong.id })}`,
        first: { ...body, note: 'Một' },
        second: { ...body, note: 'Hai' },
      };
    },
    'Tài khoản ngầm định': async () => {
      const account = (code: string) =>
        app.prisma.account.create({ data: { code, name: code, level: 1, type: 'ASSET' } });
      const [one, two, three] = [
        await account('1111'),
        await account('1112'),
        await account('131'),
      ];
      const { id: voucherTypeId } = await app.prisma.voucherType.findUniqueOrThrow({
        where: { code: SYSTEM_VOUCHER_TYPE_CODE },
      });
      const body = {
        scope: EDefaultAccountScope.Shared,
        voucherTypeId,
        transactionKind: null,
        lineRole: EEntryLineRole.Cash,
        side: EEntrySide.Credit,
      };
      return {
        path: `/default-accounts/${await added('/default-accounts', { ...body, accountId: one.id })}`,
        first: { ...body, accountId: two.id },
        second: { ...body, accountId: three.id },
      };
    },
    'Loại tiền': async () => {
      await app.prisma.currency.create({ data: { code: 'XTS', name: 'Thử', decimals: 2 } });
      return {
        path: '/currencies/XTS',
        first: { name: 'Một', decimals: 2, isBase: false },
        second: { name: 'Hai', decimals: 2, isBase: false },
      };
    },
    'Quy chế': async () => {
      const body = {
        documentNo: '01/QC',
        issuedOn: '2026-01-02',
        appliesFrom: '2026-01-02',
        topic: 'ACCOUNT',
        content: 'Nội dung',
        signedFileId: null,
      };
      return {
        path: `/accounting-regulations/${await added('/accounting-regulations', body)}`,
        first: { ...body, content: 'Một' },
        second: { ...body, content: 'Hai' },
      };
    },
    'Nguồn tiền': async () => {
      const bank = await app.prisma.bank.findFirstOrThrow();
      await app.prisma.currency.upsert({
        where: { code: 'VND' },
        update: {},
        create: { code: 'VND', name: 'Đồng', decimals: 0 },
      });
      const account = await app.prisma.account.create({
        data: { code: '1121', name: 'Tiền gửi', level: 1, type: 'ASSET', requiresCashSource: true },
      });
      const source = await app.prisma.cashSource.create({
        data: {
          companyId: group.hoanLong.id,
          code: `${OWN}VCB`,
          name: 'Vietcombank',
          kind: 'BANK',
          bankId: bank.id,
          accountNumber: '0011',
          currencyCode: 'VND',
          accountId: account.id,
          custodianUserId: group.people.chiefAccountant.id,
          status: 'INACTIVE',
        },
      });
      const body = {
        code: source.code,
        kind: 'BANK',
        bankId: bank.id,
        walletProvider: null,
        accountNumber: '0011',
        branch: null,
        currencyCode: 'VND',
        accountId: account.id,
        minBalance: null,
        maxCashBalance: null,
        confirmationFileId: null,
      };
      return {
        path: `/cash-sources/${source.id}`,
        first: { ...body, name: 'Một' },
        second: { ...body, name: 'Hai' },
      };
    },
  };

  const drop = async (): Promise<void> => {
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
    await app.prisma.currency.deleteMany({ where: { code: 'XTS' } });
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await drop();
    group = await setUpGroup(app);
    ktt1 = await newcomer('Trần Thị Một');
    ktt2 = await newcomer('Phạm Thị Hai');
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await drop();
    await app.close();
  });

  it.each(Object.keys(subjects))(
    'REPRO %s: the second save over the same reading',
    async (name) => {
      const subject = await subjects[name]?.();
      if (!subject) throw new Error(name);
      const saved: IReply = await send(ktt1, 'patch', subject.path, subject.first);
      const over = await send(ktt2, 'patch', subject.path, subject.second);
      if (saved.status !== 200) throw new Error(JSON.stringify(saved.body));
      expect(over.status).toBe(409);
    },
  );
});
