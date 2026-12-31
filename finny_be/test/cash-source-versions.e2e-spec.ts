import {
  EApiErrorCode,
  EApprovalRequestStatus,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECashSourceWarning,
  EPermissionAction,
} from '@finny/shared';
import { CashSourceStatus, CompanyRole } from '@prisma/client';
import { z } from 'zod';
import {
  allow,
  grantRole,
  IGroup,
  PASSWORD,
  registerAt,
  setUpGroup,
  waitFor,
} from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF } from './support/documents';
import { mentionsSchema } from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.126';
const RACE_ROUNDS = 5;
const CODE = 'VCB-HL';
const { CHIEF_ACCOUNTANT, CEO, ACCOUNTANT } = CompanyRole;
const {
  RecordChanged,
  RecordChangedByYou,
  RecordRemoved,
  CashSourceStatusChanged,
  CashSourceSameCustodian,
  ApprovalAlreadyPending,
  ApprovalTargetLocked,
} = EApiErrorCode;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const REQUESTED = 'CONTROL_APPROVAL_REQUESTED';
const EDITED = 'CONTROL_CASH_SOURCE_CHANGED';

interface ISession {
  token: string;
  companyId: string;
  userId: string;
  name: string;
}

const savedSchema = z.looseObject({
  source: z.looseObject({ updatedAt: z.iso.datetime(), pendingKinds: z.array(z.string()) }),
  warnings: z.array(z.string()),
});

/** FIN-01 mục 6 dòng 7 and 12, for the cash sources (UC 4.16). */
describe('Cash sources changed since they were read (e2e, US-03)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt1: ISession;
  let ktt2: ISession;
  let ceo: ISession;
  /** Who a change of custodian asks for. */
  let keepers: string[];
  let bankId: string;
  let accountId: string;

  const newcomer = async (name: string, roles: CompanyRole[]): Promise<ISession> => {
    const { accessToken, companyId, user } = await registerAt(app, group.hoanLong, roles, { name });
    return { token: accessToken, companyId, userId: user.id, name };
  };
  const sender = ({ token, companyId }: ISession) => ({ token, companyId, ip: IP });
  const source = async (over: object = {}): Promise<string> =>
    (
      await app.prisma.cashSource.create({
        data: {
          companyId: group.hoanLong.id,
          code: CODE,
          name: 'Vietcombank',
          kind: 'BANK',
          bankId,
          accountNumber: '0011',
          currencyCode: 'VND',
          accountId,
          custodianUserId: group.people.chiefAccountant.id,
          status: CashSourceStatus.ACTIVE,
          ...over,
        },
      })
    ).id;
  const draft = (over: object = {}) => ({
    name: 'Vietcombank',
    kind: 'BANK',
    bankId,
    walletProvider: null,
    accountNumber: '0011',
    branch: null,
    currencyCode: 'VND',
    accountId,
    minBalance: null,
    maxCashBalance: null,
    confirmationFileId: null,
    ...over,
  });

  const read = (id: string) => versionOf(app, 'cashSource', id);
  const edit = (by: ISession, id: string, over: object, expectedUpdatedAt: string) =>
    app.api.patch(`/cash-sources/${id}`, {
      ...sender(by),
      body: { ...draft(over), expectedUpdatedAt },
    });
  const ask = (by: ISession, id: string, action: string, version: string, over: object = {}) =>
    app.api.post(`/cash-sources/${id}/${action}`, {
      ...sender(by),
      body: {
        reason: 'Đóng tài khoản',
        ...(action === 'custodian' && { custodianUserId: keepers[0] }),
        ...over,
        expectedUpdatedAt: version,
      },
    });
  const remove = (by: ISession, id: string, version: string) =>
    app.api.delete(`/cash-sources/${id}?expectedUpdatedAt=${encodeURIComponent(version)}`, {
      ...sender(by),
    });
  const pendingId = async (targetKey: string) =>
    (
      await app.prisma.approvalRequest.findFirstOrThrow({
        where: { targetKey, status: EApprovalRequestStatus.Pending },
      })
    ).id;
  const decide = async (id: string, decision: 'approve' | 'reject' = 'approve') => {
    const reply = await app.api.post(`/approvals/${await pendingId(id)}/${decision}`, {
      ...sender(ceo),
      ...(decision === 'approve' ? { confirmPassword: PASSWORD } : { body: { note: 'Chưa cần' } }),
    });
    expect(reply.status).toBe(200);
  };

  const requests = (targetKey: string) =>
    app.prisma.approvalRequest.count({ where: { targetKey } });
  const notices = (kind: string) => app.prisma.notificationOutbox.count({ where: { kind } });
  const linesOf = (objectId: string, action: EAuditAction = EAuditAction.Update) =>
    app.prisma.auditLog.count({ where: { objectId, action } });
  const refusalOf = (reply: IReply) => {
    const { code, mentions } = mentionsSchema.parse(reply.body);
    return { status: reply.status, code, mentions };
  };
  const refused = (code: EApiErrorCode, ...change: string[]) => ({
    status: 409,
    code,
    mentions: [
      EAuditObjectType.CashSource,
      CODE,
      '',
      ...change,
      expect.stringMatching(ISO_INSTANT) as string,
    ],
  });
  const changedBy = (who: ISession, role: string = CHIEF_ACCOUNTANT) =>
    refused(RecordChanged, who.name, role);

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ktt1 = await newcomer('Trần Thị Một', [CHIEF_ACCOUNTANT]);
    ktt2 = await newcomer('Phạm Thị Hai', [CHIEF_ACCOUNTANT]);
    // The setup already names a CEO of Hoàn Long: this one takes over, under a name of the test.
    await app.prisma.userCompanyRole.deleteMany({
      where: { companyId: group.hoanLong.id, role: CEO },
    });
    ceo = await newcomer('Lê Văn Giám', [CEO]);
    keepers = [
      (await newcomer('Đỗ Thị Quỹ', [ACCOUNTANT])).userId,
      (await newcomer('Vũ Thị Tiền', [ACCOUNTANT])).userId,
    ];
    bankId = (await app.prisma.bank.findUniqueOrThrow({ where: { code: 'VCB' } })).id;
    accountId = (
      await app.prisma.account.create({
        data: { code: '1121', name: 'Tiền gửi', level: 1, type: 'ASSET' },
      })
    ).id;
  });

  afterEach(() =>
    waitFor(
      async () =>
        (await app.prisma.notificationOutbox.count({ where: { status: 'PENDING' } })) === 0,
    ),
  );

  afterAll(() => app.close());

  describe('an edit', () => {
    it('R146 is refused over the save of another, the same content too, and tells nobody', async () => {
      const id = await source();
      const version = await read(id);
      expect((await edit(ktt2, id, { name: 'Một' }, version)).status).toBe(200);

      for (const name of ['Hai', 'Một']) {
        expect(refusalOf(await edit(ktt1, id, { name }, version))).toEqual(changedBy(ktt2));
      }
      expect([await linesOf(id), await notices(EDITED)]).toEqual([1, 1]);

      // Of two roles that may do it, the first in the order of FIN-01 QT-24 a.
      await grantRole(app, ktt2.userId, group.hoanLong.id, ACCOUNTANT);
      expect((await edit(ktt2, id, { name: 'Ba' }, await read(id))).status).toBe(200);
      expect(refusalOf(await edit(ktt1, id, { name: 'Hai' }, version))).toEqual(
        changedBy(ktt2, ACCOUNTANT),
      );
    });

    it('R147 is refused over other content the caller saved in another tab', async () => {
      const id = await source();
      const version = await read(id);
      expect((await edit(ktt1, id, { name: 'Một' }, version)).status).toBe(200);

      expect(refusalOf(await edit(ktt1, id, { name: 'Hai' }, version))).toEqual(
        refused(RecordChangedByYou),
      );
      expect(await linesOf(id)).toBe(1);
    });

    it('H129 H132 sent again by the same person: one line, one notice, the same warnings', async () => {
      const id = await source();
      await source({ companyId: group.mindra.id, code: 'VCB-MD' });
      const version = await read(id);

      const first = await edit(ktt1, id, { name: 'Một' }, version);
      const again = await edit(ktt1, id, { name: ' Một ' }, version);

      expect([first.status, again.status]).toEqual([200, 200]);
      expect(again.data).toEqual(first.data);
      expect(savedSchema.parse(again.data)).toMatchObject({
        source: { name: 'Một', updatedAt: await read(id) },
        warnings: [ECashSourceWarning.MissingFile, ECashSourceWarning.AccountNumberElsewhere],
      });
      expect([await linesOf(id), await notices(EDITED)]).toEqual([1, 1]);
    });

    it('H129 a confirmation sent twice, at once or later, is taken once', async () => {
      const id = await source();
      const version = await read(id);
      const upload = await uploadFile(
        app.baseUrl,
        sender(ktt1),
        '/cash-sources/attachments/upload',
        'xac-nhan.pdf',
        BLANK_PDF,
      );
      const { storedFileId } = z.object({ storedFileId: z.uuid() }).parse(upload.data);
      const over = { confirmationFileId: storedFileId };

      expect((await edit(ktt2, id, { name: 'Một' }, version)).status).toBe(200);
      expect((await edit(ktt1, id, over, version)).code).toBe(RecordChanged);
      const now = await read(id);
      const replies = await Promise.all([1, 2].map(() => edit(ktt1, id, over, now)));
      replies.push(await edit(ktt1, id, over, now));

      expect(replies.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect([await linesOf(id), await notices(EDITED)]).toEqual([2, 2]);
    });

    it('E143 of two people saving the same at once, exactly one is kept', async () => {
      const id = await source();
      for (let round = 1; round <= RACE_ROUNDS; round += 1) {
        const version = await read(id);
        const replies = await Promise.all(
          [ktt1, ktt2].map((by) => edit(by, id, { name: `Lượt ${round}` }, version)),
        );
        expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(replies.find(({ status }) => status === 409)?.code).toBe(RecordChanged);
      }
      expect([await linesOf(id), await notices(EDITED)]).toEqual([RACE_ROUNDS, RACE_ROUNDS]);
    });

    it('E145 is refused over a change of custodian the CEO confirmed, naming the CEO', async () => {
      const id = await source();
      const version = await read(id);
      expect((await ask(ktt2, id, 'custodian', version)).status).toBe(200);
      // Waiting, the request locks the source and leaves its version.
      expect(await read(id)).toBe(version);
      expect((await edit(ktt1, id, { name: 'Một' }, version)).code).toBe(ApprovalTargetLocked);
      await decide(id);

      expect(refusalOf(await edit(ktt1, id, { name: 'Một' }, version))).toEqual(
        changedBy(ceo, CEO),
      );
    });
  });

  describe('a source deleted', () => {
    it('R148 every write on it names who deleted it', async () => {
      const id = await source();
      const version = await read(id);
      expect((await remove(ktt2, id, version)).status).toBe(204);

      const replies = [
        await edit(ktt1, id, { name: 'Một' }, version),
        await ask(ktt1, id, 'custodian', version),
        await app.api.post(`/cash-sources/${id}/deactivate/check`, { ...sender(ktt1) }),
        await ask(ktt1, id, 'deactivate', version),
        await ask(ktt1, id, 'reactivate', version),
        await remove(ktt1, id, version),
      ];
      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => refused(RecordRemoved, ktt2.name, CHIEF_ACCOUNTANT)),
      );
      expect(await requests(id)).toBe(0);
    });

    it('R148 so does one the CEO refused to add', async () => {
      const sent = await app.api.post('/cash-sources', {
        ...sender(ktt1),
        body: {
          ...draft(),
          code: CODE,
          custodianUserId: group.people.chiefAccountant.id,
          reason: 'Mở tài khoản',
        },
      });
      const { id } = z
        .looseObject({ source: z.looseObject({ id: z.uuid() }) })
        .parse(sent.data).source;
      const version = await read(id);
      await decide(id, 'reject');

      expect(refusalOf(await edit(ktt1, id, { name: 'Một' }, version))).toEqual(
        refused(RecordRemoved, ceo.name, CEO),
      );
    });

    it('R148 one of another company, or never there, stays unknown', async () => {
      const theirs = await source({ companyId: group.mindra.id });
      const version = await read(theirs);
      const never = '00000000-0000-4000-8000-000000000000';

      expect((await remove(ktt1, theirs, version)).status).toBe(404);
      await app.prisma.cashSource.delete({ where: { id: theirs } });
      for (const id of [theirs, never]) {
        expect((await edit(ktt1, id, {}, version)).status).toBe(404);
        expect((await ask(ktt1, id, 'deactivate', version)).status).toBe(404);
        expect((await remove(ktt1, id, version)).status).toBe(404);
      }
    });

    it('H131 deleted twice at once, or again, by the same person: one line', async () => {
      const id = await source();
      const version = await read(id);
      const replies = await Promise.all([1, 2].map(() => remove(ktt1, id, version)));
      replies.push(await remove(ktt1, id, version));

      expect(replies.map(({ status }) => status)).toEqual([204, 204, 204]);
      expect(await linesOf(id, EAuditAction.Delete)).toBe(1);
    });

    it('E144 an edit and a deletion from one reading leave one of the two', async () => {
      const id = await source();
      const version = await read(id);
      const [saved, removed] = await Promise.all([
        edit(ktt1, id, { name: 'Một' }, version),
        remove(ktt2, id, version),
      ]);

      if (saved.status === 200) {
        expect(refusalOf(removed)).toEqual(changedBy(ktt1));
      } else {
        expect(removed.status).toBe(204);
        expect(refusalOf(saved)).toEqual(refused(RecordRemoved, ktt2.name, CHIEF_ACCOUNTANT));
      }
    });
  });

  describe('a request to the CEO', () => {
    it('R149 is not sent, nor a deletion made, from a reading another saved over', async () => {
      const active = await source();
      const version = await read(active);
      expect((await edit(ktt2, active, { name: 'Một' }, version)).status).toBe(200);

      for (const reply of [
        await ask(ktt1, active, 'custodian', version),
        await ask(ktt1, active, 'deactivate', version),
        await remove(ktt1, active, version),
      ]) {
        expect(refusalOf(reply)).toEqual(changedBy(ktt2));
      }
      await app.prisma.cashSource.update({
        where: { id: active },
        data: { status: CashSourceStatus.INACTIVE },
      });
      expect(refusalOf(await ask(ktt1, active, 'reactivate', version))).toEqual(changedBy(ktt2));
      expect([await requests(active), await notices(REQUESTED)]).toEqual([0, 0]);
    });

    it.each([
      ['deactivate', CashSourceStatus.ACTIVE],
      ['reactivate', CashSourceStatus.INACTIVE],
      ['custodian', CashSourceStatus.ACTIVE],
    ])(
      'H130 R151 %s sent again by the same person is one request and one notice, not by another',
      async (action, status) => {
        const id = await source({ status });
        const version = await read(id);
        const replies = await Promise.all([1, 2].map(() => ask(ktt1, id, action, version)));
        replies.push(await ask(ktt1, id, action, version, { reason: ' Đóng tài khoản ' }));

        expect(replies.map(({ status: answer }) => answer)).toEqual([200, 200, 200]);
        expect(savedSchema.parse(replies[2]?.data).source.pendingKinds).toHaveLength(1);
        const pending = {
          status: 409,
          code: ApprovalAlreadyPending,
          mentions: ['CASH_SOURCE', CODE],
        };
        expect(refusalOf(await ask(ktt2, id, action, version))).toEqual(pending);
        // Another reason is another request: the CEO would not read it.
        expect(refusalOf(await ask(ktt1, id, action, version, { reason: 'Lý do khác' }))).toEqual(
          pending,
        );
        expect([await requests(id), await notices(REQUESTED)]).toEqual([1, 1]);
        expect(await read(id)).toBe(version);
      },
    );

    it('R151 another custodian is another request, not the one waiting', async () => {
      const id = await source();
      const version = await read(id);
      expect((await ask(ktt1, id, 'custodian', version)).status).toBe(200);

      const other = { custodianUserId: keepers[1] };
      expect((await ask(ktt1, id, 'custodian', version, other)).code).toBe(ApprovalAlreadyPending);
      expect(await requests(id)).toBe(1);
    });

    it('H130 stays sent when the source is renamed while it waits', async () => {
      const id = await source();
      const version = await read(id);
      expect((await ask(ktt1, id, 'deactivate', version)).status).toBe(200);
      expect((await edit(ktt2, id, { name: 'Một' }, version)).status).toBe(200);

      expect((await ask(ktt1, id, 'deactivate', version)).status).toBe(200);
      expect(await requests(id)).toBe(1);
    });

    it('R150 a stop, then a use again, the CEO carried out is told as done to whoever asks', async () => {
      const id = await source();
      await allow(app, CEO, [[EAuditModule.Fin02, EPermissionAction.Delete]]);
      for (const action of ['deactivate', 'reactivate']) {
        const version = await read(id);
        expect((await ask(ktt1, id, action, version)).status).toBe(200);
        await decide(id);
        // The CEO too, who did carry it out: nothing of theirs waits.
        for (const by of [ktt1, ktt2, ceo]) {
          for (const known of [version, await read(id)]) {
            expect((await ask(by, id, action, known)).code).toBe(CashSourceStatusChanged);
          }
        }
      }
      expect([await requests(id), await notices(REQUESTED)]).toEqual([2, 2]);
    });

    it('R152 a custodian already in place is told so, from an old reading too', async () => {
      const id = await source();
      const version = await read(id);
      expect((await ask(ktt1, id, 'custodian', version)).status).toBe(200);
      await decide(id);

      for (const known of [version, await read(id)]) {
        const again = await ask(ktt1, id, 'custodian', known);
        expect(again.code).toBe(CashSourceSameCustodian);
      }
      expect(
        refusalOf(await ask(ktt1, id, 'custodian', version, { custodianUserId: keepers[1] })),
      ).toEqual(changedBy(ceo, CEO));
      expect(await requests(id)).toBe(1);
    });
  });

  it('every write asks for the version it is made on', async () => {
    const id = await source();
    const replies = [
      await app.api.patch(`/cash-sources/${id}`, { ...sender(ktt1), body: draft() }),
      await app.api.post(`/cash-sources/${id}/custodian`, {
        ...sender(ktt1),
        body: { reason: 'x', custodianUserId: keepers[0] },
      }),
      await app.api.post(`/cash-sources/${id}/deactivate`, {
        ...sender(ktt1),
        body: { reason: 'x' },
      }),
      await app.api.post(`/cash-sources/${id}/reactivate`, {
        ...sender(ktt1),
        body: { reason: 'x' },
      }),
      await app.api.delete(`/cash-sources/${id}`, { ...sender(ktt1) }),
    ];
    expect(replies.map(({ status }) => status)).toEqual([400, 400, 400, 400, 400]);
  });
});
