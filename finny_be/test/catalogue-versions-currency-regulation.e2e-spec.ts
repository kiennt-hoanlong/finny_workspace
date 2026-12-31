import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EDefaultAccountScope,
  EEntryLineRole,
  EEntrySide,
  SYSTEM_VOUCHER_TYPE_CODE,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { grantRole, IGroup, openSession, registerAt, setUpGroup } from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF, composePdf } from './support/documents';
import { mentionsSchema, userDetailSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.125';
const RACE_ROUNDS = 5;
const CURRENCY = 'XTS';
const { RecordChanged, RecordChangedByYou, RecordRemoved, NotFound } = EApiErrorCode;
const { CHIEF_ACCOUNTANT, ACCOUNTANT } = CompanyRole;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;

interface ISession {
  token: string;
  companyId: string;
  userId: string;
  name: string;
}

/** One record as the tests meet it: what edits it, and how a refusal names it. */
interface ISubject {
  path: string;
  id: string;
  /** Two edits of it, neither holding what it holds now. */
  one: object;
  two: object;
  names: [string, string];
}

type TTable = 'currency' | 'defaultAccount' | 'accountingRegulation';

interface IRecord {
  table: TTable;
  objectType: EAuditObjectType;
  open: () => Promise<ISubject>;
  /** The refusal of a status someone else already gave it; `null` for one without a status. */
  alreadyDone: EApiErrorCode | null;
  canDelete: boolean;
  ids: Partial<Record<TCase, string>>;
}

type TCase =
  | 'again'
  | 'doublePress'
  | 'moveAgain'
  | 'deleteAgain'
  | 'other'
  | 'own'
  | 'removed'
  | 'alreadyDone'
  | 'staleAction'
  | 'atOnce'
  | 'editOrDelete';

/** FIN-01 mục 6 dòng 7 and 12, for three catalogues of FIN-02. */
describe('Currencies, default accounts and regulations changed since they were read (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt1: ISession;
  let ktt2: ISession;
  let accounts: string[];
  let pktId: string;

  const newcomer = async (
    name: string,
    roles: CompanyRole[] = [CHIEF_ACCOUNTANT],
  ): Promise<ISession> => {
    const { accessToken, companyId, user } = await registerAt(app, group.hoanLong, roles, { name });
    return { token: accessToken, companyId, userId: user.id, name };
  };
  const sender = ({ token, companyId }: ISession) => ({ token, companyId, ip: IP });
  const added = async (path: string, body: object, session = ktt1): Promise<string> => {
    const reply = await app.api.post(path, { ...sender(session), body });
    if (reply.status !== 201) throw new Error(`${path}: ${JSON.stringify(reply.body)}`);
    return z.looseObject({ id: z.uuid() }).parse(reply.data).id;
  };

  const edit = (by: ISession, { path }: ISubject, body: object, expectedUpdatedAt: string) =>
    app.api.patch(path, { ...sender(by), body: { ...body, expectedUpdatedAt } });
  const act = (by: ISession, { path }: ISubject, action: string, expectedUpdatedAt: string) =>
    app.api.post(`${path}/${action}`, { ...sender(by), body: { expectedUpdatedAt } });
  const remove = (by: ISession, { path }: ISubject, expectedUpdatedAt: string) =>
    app.api.delete(`${path}?expectedUpdatedAt=${encodeURIComponent(expectedUpdatedAt)}`, {
      ...sender(by),
    });

  const linesOf = (objectId: string, action: EAuditAction = EAuditAction.Update) =>
    app.prisma.auditLog.count({ where: { objectId, action } });
  const refusalOf = (reply: IReply) => {
    const { code, mentions } = mentionsSchema.parse(reply.body);
    return { status: reply.status, code, mentions };
  };
  const changedBy = (
    record: Pick<IRecord, 'objectType'>,
    { names }: ISubject,
    who: ISession,
    { code = RecordChanged, role = CHIEF_ACCOUNTANT }: { code?: EApiErrorCode; role?: string } = {},
  ) => ({
    status: 409,
    code,
    mentions: [
      record.objectType,
      ...names,
      who.name,
      role,
      expect.stringMatching(ISO_INSTANT) as string,
    ],
  });

  const defaultAccount = (over: object = {}) => ({
    scope: EDefaultAccountScope.Shared,
    voucherTypeId: pktId,
    transactionKind: null,
    lineRole: EEntryLineRole.Cash,
    side: EEntrySide.Credit,
    accountId: accounts[0],
    ...over,
  });
  const regulation = (over: object = {}) => ({
    documentNo: '01/QC',
    issuedOn: '2026-01-02',
    appliesFrom: '2026-01-02',
    topic: 'ACCOUNT',
    content: 'Nội dung',
    signedFileId: null,
    ...over,
  });

  const records: Record<string, IRecord> = {
    'Loại tiền': {
      table: 'currency',
      objectType: EAuditObjectType.Currency,
      alreadyDone: EApiErrorCode.CurrencyStatusChanged,
      canDelete: true,
      ids: {
        again: 'H126',
        doublePress: 'H126',
        moveAgain: 'H127',
        deleteAgain: 'H128',
        other: 'R140 R145',
        own: 'R141',
        removed: 'R142',
        alreadyDone: 'R143',
        staleAction: 'R144',
        atOnce: 'E140',
        editOrDelete: 'E141',
      },
      open: async () => {
        const values = { name: 'Thử', decimals: 2, isBase: false };
        const reply = await app.api.post('/currencies', {
          ...sender(ktt1),
          body: { ...values, code: CURRENCY },
        });
        expect(reply.status).toBe(201);
        return {
          path: `/currencies/${CURRENCY}`,
          id: CURRENCY,
          one: { ...values, name: 'Một' },
          two: { ...values, name: 'Hai' },
          names: [CURRENCY, ''],
        };
      },
    },
    'Tài khoản ngầm định': {
      table: 'defaultAccount',
      objectType: EAuditObjectType.DefaultAccount,
      alreadyDone: EApiErrorCode.DefaultAccountStatusChanged,
      canDelete: false,
      ids: {
        again: 'H28',
        doublePress: 'H28',
        moveAgain: 'H29',
        other: 'R73',
        own: 'R74',
        alreadyDone: 'R75',
        staleAction: 'R76',
        atOnce: 'E38',
      },
      open: async () => {
        const id = await added('/default-accounts', defaultAccount());
        return {
          path: `/default-accounts/${id}`,
          id,
          one: defaultAccount({ accountId: accounts[1] }),
          two: defaultAccount({ accountId: accounts[2] }),
          names: [SYSTEM_VOUCHER_TYPE_CODE, EEntryLineRole.Cash],
        };
      },
    },
    'Quy chế': {
      table: 'accountingRegulation',
      objectType: EAuditObjectType.AccountingRegulation,
      alreadyDone: null,
      canDelete: true,
      ids: {
        again: 'H101',
        doublePress: 'H101',
        deleteAgain: 'H102',
        other: 'R114',
        own: 'R115',
        removed: 'R116',
        staleAction: 'R117',
        atOnce: 'E93',
        editOrDelete: 'E94',
      },
      open: async () => {
        const id = await added('/accounting-regulations', regulation());
        return {
          path: `/accounting-regulations/${id}`,
          id,
          one: regulation({ content: 'Một' }),
          two: regulation({ content: 'Hai' }),
          names: ['01/QC', ''],
        };
      },
    },
  };
  /** The records a case is about, each under the id the case has in its own story. */
  const casesOf = (name: TCase) =>
    Object.entries(records).flatMap(([kind, record]): [string, string, IRecord][] => {
      const id = record.ids[name];
      return id ? [[id, kind, record]] : [];
    });
  const openRead = async (record: IRecord) => {
    const subject = await record.open();
    const read = await versionOf(app, record.table, subject.id);
    return { subject, read, now: () => versionOf(app, record.table, subject.id) };
  };

  const dropCurrency = () => app.prisma.currency.deleteMany({ where: { code: CURRENCY } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await dropCurrency();
    group = await setUpGroup(app);
    ktt1 = await newcomer('Trần Thị Một');
    ktt2 = await newcomer('Phạm Thị Hai');
    accounts = [];
    for (const code of ['1111', '1112', '131']) {
      const { id } = await app.prisma.account.create({
        data: { code, name: code, level: 1, type: 'ASSET' },
      });
      accounts.push(id);
    }
    pktId = (
      await app.prisma.voucherType.findUniqueOrThrow({ where: { code: SYSTEM_VOUCHER_TYPE_CODE } })
    ).id;
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropCurrency();
    await app.close();
  });

  describe('an edit', () => {
    it.each(casesOf('other'))(
      '%s %s: refused over the save of another, the same content too, naming who and their only role',
      async (_id, _kind, record) => {
        const { subject, read, now } = await openRead(record);
        const holdsTwo = await newcomer('Lê Văn Ba', [CHIEF_ACCOUNTANT, ACCOUNTANT]);

        expect((await edit(ktt2, subject, subject.one, read)).status).toBe(200);
        const between = await now();

        for (const body of [subject.two, subject.one]) {
          expect(refusalOf(await edit(ktt1, subject, body, read))).toEqual(
            changedBy(record, subject, ktt2),
          );
        }
        expect((await edit(holdsTwo, subject, subject.two, between)).status).toBe(200);
        expect(refusalOf(await edit(ktt1, subject, subject.one, read))).toEqual(
          changedBy(record, subject, holdsTwo, { role: ACCOUNTANT }),
        );
        expect(await linesOf(subject.id)).toBe(2);
      },
    );

    it.each(casesOf('own'))(
      '%s %s: refused over other content the caller saved in another tab',
      async (_id, _kind, record) => {
        const { subject, read } = await openRead(record);
        expect((await edit(ktt1, subject, subject.one, read)).status).toBe(200);

        expect(refusalOf(await edit(ktt1, subject, subject.two, read))).toEqual({
          status: 409,
          code: RecordChangedByYou,
          mentions: [
            record.objectType,
            ...subject.names,
            expect.stringMatching(ISO_INSTANT) as string,
          ],
        });
        expect(await linesOf(subject.id)).toBe(1);
      },
    );

    it.each(casesOf('again'))(
      '%s %s: sent again by the same person is a success written once',
      async (_id, _kind, record) => {
        const { subject, read, now } = await openRead(record);
        const first = await edit(ktt1, subject, subject.one, read);
        const saved = await now();
        const again = await edit(ktt1, subject, subject.one, read);

        expect([first.status, again.status]).toEqual([200, 200]);
        expect(again.data).toEqual(first.data);
        expect(first.data).toMatchObject({ updatedAt: saved });
        expect(await now()).toBe(saved);
        expect(await linesOf(subject.id)).toBe(1);
      },
    );

    it.each(casesOf('doublePress'))(
      '%s %s: two presses at once are written once',
      async (_id, _kind, record) => {
        const { subject, now } = await openRead(record);
        for (let round = 1; round <= RACE_ROUNDS; round += 1) {
          const body = round % 2 === 1 ? subject.one : subject.two;
          const read = await now();
          const replies = await Promise.all([1, 2].map(() => edit(ktt1, subject, body, read)));
          expect(replies.map(({ status }) => status)).toEqual([200, 200]);
          expect(await linesOf(subject.id)).toBe(round);
        }
      },
    );

    it.each(casesOf('atOnce'))(
      '%s %s: of two people saving the same at once, exactly one is kept',
      async (_id, _kind, record) => {
        const { subject, now } = await openRead(record);
        for (let round = 1; round <= RACE_ROUNDS; round += 1) {
          const body = round % 2 === 1 ? subject.one : subject.two;
          const read = await now();
          const replies = await Promise.all(
            [ktt1, ktt2].map((by) => edit(by, subject, body, read)),
          );
          expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
          expect(replies.find(({ status }) => status === 409)?.code).toBe(RecordChanged);
          expect(await linesOf(subject.id)).toBe(round);
        }
      },
    );
  });

  describe('a deletion', () => {
    it.each(casesOf('deleteAgain'))(
      '%s %s: sent again by the same person, or twice at once, is a success written once',
      async (_id, _kind, record) => {
        const { subject, read } = await openRead(record);
        const twice = await Promise.all([1, 2].map(() => remove(ktt1, subject, read)));

        expect(twice.map(({ status }) => status)).toEqual([204, 204]);
        expect((await remove(ktt1, subject, read)).status).toBe(204);
        expect(await linesOf(subject.id, EAuditAction.Delete)).toBe(1);
      },
    );

    it.each(casesOf('removed'))(
      '%s %s: every write on one another deleted is told who deleted it',
      async (_id, _kind, record) => {
        const { subject, read } = await openRead(record);
        expect((await remove(ktt2, subject, read)).status).toBe(204);

        const replies = [
          await edit(ktt1, subject, subject.one, read),
          await remove(ktt1, subject, read),
          ...(record.alreadyDone
            ? [
                await act(ktt1, subject, 'deactivate', read),
                await act(ktt1, subject, 'reactivate', read),
              ]
            : []),
        ];
        const removed = changedBy(record, subject, ktt2, { code: RecordRemoved });
        expect(replies.map(refusalOf)).toEqual(replies.map(() => removed));
        // Whoever deleted it is told so too, unless they delete it again.
        expect((await edit(ktt2, subject, subject.one, read)).code).toBe(RecordRemoved);
      },
    );

    it.each(casesOf('editOrDelete'))(
      '%s %s: an edit and a deletion from one reading leave one of the two',
      async (_id, _kind, record) => {
        const { subject, read } = await openRead(record);
        const [saved, removed] = await Promise.all([
          edit(ktt1, subject, subject.one, read),
          remove(ktt2, subject, read),
        ]);

        if (saved.status === 200) {
          expect(refusalOf(removed)).toEqual(changedBy(record, subject, ktt1));
        } else {
          expect(removed.status).toBe(204);
          expect(refusalOf(saved)).toEqual(
            changedBy(record, subject, ktt2, { code: RecordRemoved }),
          );
        }
        expect(await linesOf(subject.id)).toBe(saved.status === 200 ? 1 : 0);
      },
    );
  });

  describe('a stop, a use again and a deletion from an old reading', () => {
    it.each(casesOf('staleAction'))(
      '%s %s: refused while another saved it since',
      async (_id, _kind, record) => {
        const { subject, read, now } = await openRead(record);
        expect((await edit(ktt2, subject, subject.one, read)).status).toBe(200);
        const changed = changedBy(record, subject, ktt2);

        if (record.canDelete) {
          expect(refusalOf(await remove(ktt1, subject, read))).toEqual(changed);
        }
        if (record.alreadyDone) {
          expect(refusalOf(await act(ktt1, subject, 'deactivate', read))).toEqual(changed);
          expect((await act(ktt1, subject, 'deactivate', await now())).status).toBe(200);
          const stopped = await now();
          expect((await edit(ktt2, subject, subject.two, stopped)).status).toBe(200);
          expect(refusalOf(await act(ktt1, subject, 'reactivate', stopped))).toEqual(changed);
        }
        expect(await now()).not.toBe(read);
      },
    );

    it.each(casesOf('moveAgain'))(
      '%s %s: a stop and a use again pressed twice by one person are written once each',
      async (_id, _kind, record) => {
        const { subject, read, now } = await openRead(record);

        const stops = await Promise.all([1, 2].map(() => act(ktt1, subject, 'deactivate', read)));
        stops.push(await act(ktt1, subject, 'deactivate', read));
        expect(stops.map(({ status }) => status)).toEqual([200, 200, 200]);
        expect(stops[2]?.data).toMatchObject({ status: 'INACTIVE' });
        expect(await linesOf(subject.id)).toBe(1);

        const stopped = await now();
        const uses = [
          await act(ktt1, subject, 'reactivate', stopped),
          await act(ktt1, subject, 'reactivate', stopped),
        ];
        expect(uses.map(({ status }) => status)).toEqual([200, 200]);
        expect(await linesOf(subject.id)).toBe(2);
      },
    );

    it.each(casesOf('alreadyDone'))(
      '%s %s: one another already did is told as done, whatever reading it names',
      async (_id, _kind, record) => {
        const { subject, read, now } = await openRead(record);
        expect((await act(ktt2, subject, 'deactivate', read)).status).toBe(200);
        const stopped = await now();

        for (const version of [read, stopped]) {
          expect((await act(ktt1, subject, 'deactivate', version)).code).toBe(record.alreadyDone);
        }
        expect((await act(ktt2, subject, 'reactivate', stopped)).status).toBe(200);
        expect((await act(ktt1, subject, 'reactivate', stopped)).code).toBe(record.alreadyDone);
        expect(await linesOf(subject.id)).toBe(2);
      },
    );
  });

  it('every write asks for the version it is made on, and knows no record that never was', async () => {
    for (const record of Object.values(records)) {
      const { subject, read } = await openRead(record);
      const bare = [
        await app.api.patch(subject.path, { ...sender(ktt1), body: subject.one }),
        ...(record.canDelete ? [await app.api.delete(subject.path, { ...sender(ktt1) })] : []),
        ...(record.alreadyDone
          ? [
              await app.api.post(`${subject.path}/deactivate`, { ...sender(ktt1) }),
              await app.api.post(`${subject.path}/reactivate`, { ...sender(ktt1) }),
            ]
          : []),
      ];
      expect(bare.map(({ status }) => status)).toEqual(bare.map(() => 400));
      const unknown = record.table === 'currency' ? 'XXX' : '00000000-0000-4000-8000-000000000000';
      const missing = { ...subject, path: subject.path.replace(subject.id, unknown) };
      expect((await edit(ktt1, missing, subject.one, read)).code).toBe(NotFound);
      expect(await versionOf(app, record.table, subject.id)).toBe(read);
    }
  });

  it('E142 a currency edit that changes nothing writes nothing, and is still refused when stale', async () => {
    const record = records['Loại tiền'];
    if (!record) throw new Error('no currency');
    const { subject, read, now } = await openRead(record);
    const same = { ...subject.one, name: 'Thử' };

    expect((await edit(ktt2, subject, same, read)).status).toBe(200);
    expect(await now()).toBe(read);
    expect(await linesOf(subject.id)).toBe(0);

    expect((await edit(ktt1, subject, subject.one, read)).status).toBe(200);
    // The form still holds what it read: it changes nothing of its own, but not over a newer name.
    expect((await edit(ktt2, subject, same, read)).code).toBe(RecordChanged);
    // Another who typed the same name is told too: they did not save it.
    expect(refusalOf(await edit(ktt2, subject, subject.one, read))).toEqual(
      changedBy(record, subject, ktt1),
    );
    expect(await linesOf(subject.id)).toBe(1);
  });

  it('R154 names whoever saved it as they are called now, and with their role once locked', async () => {
    const record = records['Loại tiền'];
    if (!record) throw new Error('no currency');
    const { subject, read } = await openRead(record);
    expect((await edit(ktt2, subject, subject.one, read)).status).toBe(200);
    const { token, companyId } = await openSession(app, group.people.administrator.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
    const admin = { token, companyId, ip: IP };
    const path = `/users/${ktt2.userId}`;

    const { email, phone, defaultCompanyId, updatedAt } = userDetailSchema.parse(
      (await app.api.get(path, admin)).data,
    );
    const name = 'Phạm Thị Hai Mới';
    const renamed = await app.api.patch(path, {
      ...admin,
      body: { email, name, phone, defaultCompanyId, updatedAt },
    });
    expect(renamed.status).toBe(200);
    const named = changedBy(record, subject, { ...ktt2, name });
    expect(refusalOf(await edit(ktt1, subject, subject.two, read))).toEqual(named);

    expect((await app.api.post(`${path}/lock`, admin)).status).toBeLessThan(300);
    expect(refusalOf(await edit(ktt1, subject, subject.two, read))).toEqual(named);
    expect(await linesOf(subject.id)).toBe(1);
  });

  it('R77 a default account moved to a company names who moved it, though its line went there', async () => {
    const id = await added('/default-accounts', defaultAccount({ voucherTypeId: null }));
    const subject = { path: `/default-accounts/${id}`, id, one: {}, two: {} };
    const named: ISubject = { ...subject, names: ['', EEntryLineRole.Cash] };
    const record = { objectType: EAuditObjectType.DefaultAccount };
    const own = defaultAccount({ voucherTypeId: null, scope: EDefaultAccountScope.Company });
    const read = await versionOf(app, 'defaultAccount', id);

    expect((await edit(ktt2, named, own, read)).status).toBe(200);
    expect(refusalOf(await edit(ktt1, named, own, read))).toEqual(changedBy(record, named, ktt2));

    // The same person sending the move again finds their own line in that company.
    expect((await edit(ktt2, named, own, read)).status).toBe(200);
    const moved = await versionOf(app, 'defaultAccount', id);
    const shared = { ...own, scope: EDefaultAccountScope.Shared };
    expect((await edit(ktt1, named, shared, moved)).status).toBe(200);
    expect((await act(ktt1, named, 'deactivate', moved)).code).toBe(RecordChangedByYou);
    expect(await linesOf(id)).toBe(2);
  });

  it('E39 a default account of another company stays unknown, whoever moved it there', async () => {
    await grantRole(app, ktt2.userId, group.mindra.id, CHIEF_ACCOUNTANT);
    const id = await added('/default-accounts', defaultAccount());
    const read = await versionOf(app, 'defaultAccount', id);
    await app.prisma.defaultAccount.update({
      where: { id },
      data: { companyId: group.mindra.id },
    });
    const named: ISubject = {
      path: `/default-accounts/${id}`,
      id,
      one: {},
      two: {},
      names: ['', ''],
    };

    expect((await edit(ktt1, named, defaultAccount(), read)).code).toBe(NotFound);
    expect((await act(ktt1, named, 'deactivate', read)).code).toBe(NotFound);
  });

  describe('the signed file of a regulation', () => {
    const upload = async (by: ISession, name: string, bytes = BLANK_PDF): Promise<string> => {
      const reply = await uploadFile(
        app.baseUrl,
        sender(by),
        '/accounting-regulations/attachments/upload',
        name,
        bytes,
      );
      return z.object({ storedFileId: z.uuid() }).parse(reply.data).storedFileId;
    };
    const replaced = (ownerId: string) => app.prisma.replacedFile.count({ where: { ownerId } });
    /** A regulation that holds a first file. */
    const openSigned = async () => {
      const signedFileId = await upload(ktt1, 'ban-1.pdf', composePdf(['(1)']));
      const id = await added('/accounting-regulations', regulation({ signedFileId }));
      const subject: ISubject = {
        path: `/accounting-regulations/${id}`,
        id,
        one: regulation({ content: 'Một', signedFileId }),
        two: {},
        names: ['01/QC', ''],
      };
      return { subject, read: await versionOf(app, 'accountingRegulation', id) };
    };

    it('R114 a refused save takes no upload and replaces no file', async () => {
      const { subject, read } = await openSigned();
      const next = await upload(ktt1, 'ban-2.pdf', composePdf(['(2)']));
      expect((await edit(ktt2, subject, subject.one, read)).status).toBe(200);

      const body = regulation({ signedFileId: next });
      expect((await edit(ktt1, subject, body, read)).code).toBe(RecordChanged);
      expect(await replaced(subject.id)).toBe(0);

      // The upload is still free: the form sends it again on the newer reading.
      const now = await versionOf(app, 'accountingRegulation', subject.id);
      expect((await edit(ktt1, subject, body, now)).status).toBe(200);
      expect(await replaced(subject.id)).toBe(1);
    });

    it('E95 a save with a new file sent twice, at once or later, takes it once', async () => {
      const { subject, read } = await openSigned();
      const next = await upload(ktt1, 'ban-2.pdf', composePdf(['(2)']));
      const body = regulation({ signedFileId: next });

      const replies = await Promise.all([1, 2].map(() => edit(ktt1, subject, body, read)));
      replies.push(await edit(ktt1, subject, body, read));

      expect(replies.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(replies[2]?.data).toMatchObject({ signedFile: { id: next } });
      expect(await replaced(subject.id)).toBe(1);
      expect(await linesOf(subject.id)).toBe(1);
      // The same words with another file are other content.
      const third = regulation({ signedFileId: await upload(ktt1, 'ban-3.pdf') });
      expect((await edit(ktt1, subject, third, read)).code).toBe(RecordChangedByYou);
      expect(await replaced(subject.id)).toBe(1);
    });
  });
});
