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
  };

  const drop = async (): Promise<void> => {
    await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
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
