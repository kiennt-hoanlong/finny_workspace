import {
  EApiErrorCode,
  EAuditModule,
  ENoticeGroup,
  ENoticeOpening,
  EPermissionAction,
  ENoticeReason,
  ENoticeResendResult,
  ENoticeStatus,
  NOTICE_SHARED_COMPANY,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
import { ELarkFailure } from '../src/lark/lark-error';
import {
  MY_PROFILE_RECORD,
  NoticeTargetsService,
} from '../src/modules/notifications/notice-targets.service';
import { grantRole, IGroup, ISession, openSession, setUpGroup, waitFor } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { larkError } from './support/fake-lark';
import {
  larkPauseWarningSchema,
  noticeDetailSchema,
  noticeFiltersSchema,
  noticeListItemSchema,
  noticeOpeningSchema,
  noticeResendBatchSchema,
  noticeResendOutcomeSchema,
} from './support/notice-schemas';

const at = (time: string, day = '2027-01-13'): Date => new Date(`${day}T${time}:00+07:00`);
const listSchema = z.array(noticeListItemSchema);

/** FIN-04 UC-02 "Xem thông báo đã gửi và gửi lại thông báo lỗi", through the API. */
describe('FIN-04 the notices sent ("Thông báo đã gửi")', () => {
  let app: ITestApp;
  let group: IGroup;
  let admin: ISession;
  let serial = 0;

  /** A notice written straight to the table, as the queue would have left it. */
  const seed = (data: Partial<Prisma.NoticeUncheckedCreateInput> = {}) => {
    serial += 1;
    const createdAt = (data.createdAt as Date | undefined) ?? at('09:30');
    return app.prisma.notice.create({
      data: {
        kind: 'LARK_LINK_CONFIRMED',
        group: ENoticeGroup.Task,
        recipientUserId: group.people.chiefAccountant.id,
        recipientName: 'Kế toán trưởng',
        companyId: group.hoanLong.id,
        companyKey: data.companyId ?? group.hoanLong.id,
        eventKey: `SK-${serial}`,
        title: 'Finny: nhớ đổi mã bên MISA',
        body: 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200',
        status: ENoticeStatus.Sent,
        sendKey: `key-${serial}`,
        deadlineAt: new Date(createdAt.getTime() + 24 * 3_600_000),
        createdAt,
        ...data,
      },
    });
  };
  const failed = (data: Partial<Prisma.NoticeUncheckedCreateInput> = {}) =>
    seed({ status: ENoticeStatus.Failed, reason: ENoticeReason.RecipientNotFound, ...data });
  const list = async (session: ISession, query = '') => {
    const reply = await app.api.get(`/notices${query}`, { token: session.token });
    expect(reply.status).toBe(200);
    return listSchema.parse(reply.data);
  };
  const titles = async (session: ISession, query = '') =>
    (await list(session, query)).map(({ title }) => title);

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.lark.reset();
    group = await setUpGroup(app);
    Object.values(group.people).forEach(({ email }) => app.lark.addAccount(email));
    // The administrator of the sample holds the role at both companies.
    for (const company of [group.hoanLong, group.mindra]) {
      await app.prisma.userCompanyRole.createMany({
        data: [
          {
            userId: group.people.administrator.id,
            companyId: company.id,
            role: CompanyRole.COMPANY_ADMIN,
          },
        ],
        skipDuplicates: true,
      });
    }
    admin = await openSession(app, group.people.administrator.email);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  describe('who sees what', () => {
    it('E3: someone without View of FIN-04 anywhere is refused, and the refusal is logged', async () => {
      const qc = await openSession(app, group.people.qcHead.email);
      await seed();

      const reply = await app.api.get('/notices', { token: qc.token });

      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect((await app.api.get('/notices/filters', { token: qc.token })).status).toBe(403);
      await waitFor(
        async () =>
          (await app.prisma.auditLog.count({ where: { actorId: qc.userId, action: 'REJECTED' } })) >
          0,
      );
    });

    it('shows the notices of every company where the viewer holds View, and those of no company, whatever company they work in', async () => {
      await seed({ title: 'Của Hoàn Long' });
      await seed({ title: 'Của Mindra', companyId: group.mindra.id });
      await seed({ title: 'Dùng chung', companyId: null, companyKey: '' });
      // The director of Mindra also drafts vouchers at Hoàn Long, and works there now.
      await grantRole(
        app,
        group.people.directorMindra.id,
        group.hoanLong.id,
        CompanyRole.REQUESTER,
      );
      const director = await openSession(app, group.people.directorMindra.email, {
        companyId: group.hoanLong.id,
      });

      expect((await titles(director)).sort()).toEqual(['Của Mindra', 'Dùng chung']);
      expect((await titles(admin)).sort()).toEqual(['Của Hoàn Long', 'Của Mindra', 'Dùng chung']);
    });

    it('answers "not found" for a notice of a company the viewer does not see', async () => {
      const notice = await seed();
      const director = await openSession(app, group.people.directorMindra.email);

      expect((await app.api.get(`/notices/${notice.id}`, { token: director.token })).status).toBe(
        404,
      );
    });
  });

  describe('the list', () => {
    it('shows the newest first, 50 a page, each row with what the screen shows', async () => {
      await seed({ title: 'Cũ', createdAt: at('08:00') });
      const newest = await seed({
        title: 'Mới',
        createdAt: at('10:05'),
        status: ENoticeStatus.Sent,
        sentAt: at('10:05'),
        readAt: at('10:12'),
      });

      const reply = await app.api.get('/notices', { token: admin.token });
      const rows = listSchema.parse(reply.data);

      expect(rows.map(({ title }) => title)).toEqual(['Mới', 'Cũ']);
      expect(rows[0]).toEqual({
        id: newest.id,
        createdAt: at('10:05').toISOString(),
        recipientName: 'Kế toán trưởng',
        companyName: group.hoanLong.name,
        group: ENoticeGroup.Task,
        title: 'Mới',
        status: ENoticeStatus.Sent,
        reason: null,
        sentAt: at('10:05').toISOString(),
        readAt: at('10:12').toISOString(),
        canResend: false,
        isBeingSent: false,
        lostRoleName: null,
      });
      expect(reply.body).toMatchObject({ meta: { page: 1, limit: 50, total: 2, totalPages: 1 } });
    });

    it('finds a piece of text in the title, the text or the record, whatever the case', async () => {
      await seed({ title: 'Finny: nhớ đổi mã bên MISA' });
      await seed({ title: 'Khác', body: 'có chữ misa ở nội dung' });
      await seed({ title: 'Bản ghi', body: 'x', recordLabel: 'Đối tác MISA-01' });
      await seed({ title: 'Không liên quan', body: 'x' });

      expect((await titles(admin, `?q=${encodeURIComponent('mã bên misa')}`)).sort()).toEqual([
        'Finny: nhớ đổi mã bên MISA',
      ]);
      expect((await titles(admin, '?q=MISA')).sort()).toEqual([
        'Bản ghi',
        'Finny: nhớ đổi mã bên MISA',
        'Khác',
      ]);
    });

    it('filters by recipient, company, group, status, reason and day', async () => {
      await seed({ title: 'A', group: ENoticeGroup.Control, createdAt: at('23:30', '2027-01-12') });
      await failed({ title: 'B', companyId: group.mindra.id, companyKey: group.mindra.id });
      await seed({
        title: 'C',
        companyId: null,
        companyKey: '',
        recipientUserId: group.people.qcHead.id,
        createdAt: at('00:10', '2027-01-14'),
      });

      expect(await titles(admin, `?recipientId=${group.people.qcHead.id}`)).toEqual(['C']);
      expect(await titles(admin, `?companyId=${group.mindra.id}`)).toEqual(['B']);
      expect(await titles(admin, `?companyId=${NOTICE_SHARED_COMPANY}`)).toEqual(['C']);
      expect(await titles(admin, `?group=${ENoticeGroup.Control}`)).toEqual(['A']);
      expect(await titles(admin, `?status=${ENoticeStatus.Failed}`)).toEqual(['B']);
      expect(await titles(admin, `?reason=${ENoticeReason.RecipientNotFound}`)).toEqual(['B']);
      // Days are days in Viet Nam: 23:30 of the 12th and 00:10 of the 14th are outside the 13th.
      expect(await titles(admin, '?from=2027-01-13&to=2027-01-13')).toEqual(['B']);
      expect(await titles(admin, '?from=2027-01-12&to=2027-01-12')).toEqual(['A']);
    });

    it('refuses a first day after the last', async () => {
      const reply = await app.api.get('/notices?from=2027-01-15&to=2027-01-13', {
        token: admin.token,
      });

      expect(reply.status).toBe(400);
    });

    it('sorts the shared column by group, then by title', async () => {
      await seed({ title: 'b', group: ENoticeGroup.Task });
      await seed({ title: 'a', group: ENoticeGroup.Task });
      await seed({ title: 'z', group: ENoticeGroup.Approval });
      await seed({ title: 'm', group: ENoticeGroup.Control });

      expect(await titles(admin, '?sort=group&order=asc')).toEqual(['z', 'm', 'a', 'b']);
      expect(await titles(admin, '?sort=group&order=desc')).toEqual(['b', 'a', 'm', 'z']);
    });

    it('sorts names and titles as Vietnamese does, not by the bytes of the letters', async () => {
      const names = ['Dũng', 'Đỗ Hà', 'Em', 'Trưởng bộ phận chiến lược', 'Trưởng bộ phận QC'];
      for (const name of [...names].reverse()) {
        await seed({ recipientName: name, title: name });
      }
      const recipients = async (order: string) =>
        (await list(admin, `?sort=recipient&order=${order}`)).map((row) => row.recipientName);

      expect(await recipients('asc')).toEqual(names);
      expect(await recipients('desc')).toEqual([...names].reverse());
      expect(await titles(admin, '?sort=group&order=asc')).toEqual(names);
    });

    it('still finds a piece of a title, whatever the case, in the Vietnamese collation', async () => {
      await seed({ title: 'Đối tác ĐỔI MÃ' });

      expect(await titles(admin, `?q=${encodeURIComponent('đổi mã')}`)).toContain('Đối tác ĐỔI MÃ');
    });

    it('shows as many rows a page as asked for, never more than 50', async () => {
      for (let index = 0; index < 21; index += 1) await seed();

      expect(await list(admin, '?limit=20')).toHaveLength(20);
      expect(await list(admin, '?limit=20&page=2')).toHaveLength(1);
      const reply = await app.api.get('/notices?limit=51', { token: admin.token });
      expect(reply.status).toBe(400);
    });

    it('offers the recipients in the order of Vietnamese names', async () => {
      const { qcHead, chiefAccountant } = group.people;
      const rename = async (id: string, name: string) =>
        app.prisma.user.update({ where: { id }, data: { name } });
      await rename(qcHead.id, 'Đỗ Hà');
      await rename(chiefAccountant.id, 'Em');
      await seed({ recipientUserId: chiefAccountant.id });
      await seed({ recipientUserId: qcHead.id });

      const reply = await app.api.get('/notices/filters', { token: admin.token });

      expect(noticeFiltersSchema.parse(reply.data).recipients.map(({ name }) => name)).toEqual([
        'Đỗ Hà',
        'Em',
      ]);
    });

    it('shows every field of a notice when a row is opened', async () => {
      const notice = await failed({
        sentByRole: CompanyRole.CHIEF_ACCOUNTANT,
        recordType: 'PARTNER',
        recordId: 'p-1',
        recordLabel: 'Đối tác DT00200',
        eventKey: 'SK-20270113-0001',
      });

      const reply = await app.api.get(`/notices/${notice.id}`, { token: admin.token });

      expect(noticeDetailSchema.parse(reply.data)).toMatchObject({
        sentByRoleName: 'Kế toán trưởng',
        eventKey: 'SK-20270113-0001',
        body: 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200',
        recordLabel: 'Đối tác DT00200',
        autoRetries: 0,
        status: ENoticeStatus.Failed,
        reason: ENoticeReason.RecipientNotFound,
        canResend: true,
        lostRoleName: null,
      });
    });

    it('A9: says which role the recipient of a failed notice no longer holds', async () => {
      const notice = await failed({
        recipientUserId: group.people.qcHead.id,
        sentByRole: CompanyRole.CHIEF_ACCOUNTANT,
      });

      const [row] = await list(admin, `?recipientId=${group.people.qcHead.id}`);

      expect(row).toMatchObject({ id: notice.id, lostRoleName: 'Kế toán trưởng' });
    });

    it('offers as filters everyone who received a notice the viewer sees, and the companies by code', async () => {
      await seed({ recipientUserId: group.people.qcHead.id, companyId: group.mindra.id });
      await seed();

      const reply = await app.api.get('/notices/filters', { token: admin.token });
      const filters = noticeFiltersSchema.parse(reply.data);

      expect(filters.recipients.map(({ id }) => id).sort()).toEqual(
        [group.people.qcHead.id, group.people.chiefAccountant.id].sort(),
      );
      expect(filters.companies.map(({ code }) => code)).toEqual(['HL', 'MDR']);
      expect(filters.warning).toBeNull();
      expect(filters.canResend).toBe(true);
    });
  });

  describe('sending again', () => {
    it('lets who holds Update send a failed notice again, and logs it', async () => {
      const notice = await failed();

      const reply = await app.api.post(`/notices/${notice.id}/resend`, {
        token: admin.token,
        companyId: admin.companyId,
      });

      expect(reply.status).toBe(200);
      expect(noticeResendOutcomeSchema.parse(reply.data)).toEqual({
        result: ENoticeResendResult.Sent,
        reason: null,
        isPaused: false,
      });
      expect(await app.prisma.notice.findUniqueOrThrow({ where: { id: notice.id } })).toMatchObject(
        {
          status: ENoticeStatus.Sent,
          providerMessageId: 'om_1',
        },
      );
      expect(
        await app.prisma.auditLog.count({
          where: { objectType: 'NOTICE', objectId: notice.id, actorId: admin.userId },
        }),
      ).toBe(1);
    });

    it('E4: refuses who holds View alone, for the row and past the screen', async () => {
      const notice = await failed();
      const ceo = await openSession(app, group.people.ceoHoanLong.email);

      const [row] = await list(ceo);
      const reply = await app.api.post(`/notices/${notice.id}/resend`, {
        token: ceo.token,
        companyId: ceo.companyId,
      });

      const filters = await app.api.get('/notices/filters', { token: ceo.token });

      expect(row?.canResend).toBe(false);
      expect(noticeFiltersSchema.parse(filters.data).canResend).toBe(false);
      expect([reply.status, reply.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
      expect(app.lark.sendCalls).toBe(0);
    });

    it('E2: stays failed with the reason of the new send', async () => {
      const notice = await failed();
      app.lark.failure = larkError(ELarkFailure.Refused, 230013);

      const reply = await app.api.post(`/notices/${notice.id}/resend`, {
        token: admin.token,
        companyId: admin.companyId,
      });

      expect(noticeResendOutcomeSchema.parse(reply.data)).toEqual({
        result: ENoticeResendResult.Failed,
        reason: ENoticeReason.RecipientOutOfScope,
        isPaused: false,
      });
    });

    it('A6: two presses at once send the notice once; the other is told someone else did', async () => {
      const notice = await failed();
      const press = () =>
        app.api.post(`/notices/${notice.id}/resend`, {
          token: admin.token,
          companyId: admin.companyId,
        });

      const replies = await Promise.all([press(), press(), press()]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.NoticeAlreadyHandled,
      );
      expect(app.lark.messages).toHaveLength(1);
    });

    it('A3: a notice that is not failed cannot be sent again', async () => {
      const notice = await seed();

      const reply = await app.api.post(`/notices/${notice.id}/resend`, {
        token: admin.token,
        companyId: admin.companyId,
      });

      expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.NoticeAlreadyHandled]);
    });

    it('A2: sends the ticked rows in the background and counts how each ended', async () => {
      const sent = await failed({ title: 'gửi được' });
      const stillFailed = await failed({
        title: 'vẫn lỗi',
        recipientUserId: group.people.qcHead.id,
      });
      const notFailed = await seed({ title: 'đã gửi rồi' });
      app.lark.refuse(
        (await app.lark.findAccountByEmail(group.people.qcHead.email))?.unionId ?? '',
        larkError(ELarkFailure.Refused, 230013),
      );

      const started = await app.api.post('/notices/resend-batches', {
        token: admin.token,
        companyId: admin.companyId,
        body: { noticeIds: [sent.id, stillFailed.id, notFailed.id] },
      });
      const { id } = noticeResendBatchSchema.parse(started.data);
      const read = async () =>
        noticeResendBatchSchema.parse(
          (await app.api.get(`/notices/resend-batches/${id}`, { token: admin.token })).data,
        );
      await waitFor(async () => (await read()).isFinished);

      expect(await read()).toEqual({
        id,
        total: 3,
        isFinished: true,
        sent: 1,
        failed: 1,
        waiting: 0,
        stopped: 0,
        locked: 0,
        skipped: 1,
      });
    });

    it('refuses more than 50 rows at once, and a row the caller may not send again', async () => {
      const ids = Array.from(
        { length: 51 },
        (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
      );
      const tooMany = await app.api.post('/notices/resend-batches', {
        token: admin.token,
        companyId: admin.companyId,
        body: { noticeIds: ids },
      });
      const notice = await failed();
      const ceo = await openSession(app, group.people.ceoHoanLong.email);
      const refused = await app.api.post('/notices/resend-batches', {
        token: ceo.token,
        companyId: ceo.companyId,
        body: { noticeIds: [notice.id] },
      });

      expect([tooMany.status, tooMany.code]).toEqual([400, EApiErrorCode.NoticeResendTooMany]);
      expect([refused.status, refused.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
    });
  });

  describe('"Mở bản ghi từ thông báo"', () => {
    const RECORD = 'TEST_RECORD';
    let place: { companyId: string | null; isThere: boolean; openTo: string | null };
    const opening = async (session: ISession, noticeId: string) =>
      noticeOpeningSchema.parse(
        (
          await app.api.post(`/notices/${noticeId}/opening`, {
            token: session.token,
            companyId: session.companyId,
          })
        ).data,
      );
    const about = (data: Partial<Prisma.NoticeUncheckedCreateInput> = {}) =>
      seed({ recordType: RECORD, recordId: 'r-1', recordLabel: 'Đối tác DT00200', ...data });
    const readAtOf = async (id: string) =>
      (await app.prisma.notice.findUniqueOrThrow({ where: { id } })).readAt;

    beforeEach(() => {
      place = { companyId: null, isThere: true, openTo: null };
      // A record anyone holding View of FIN-04 at its company may see.
      app.get(NoticeTargetsService).register({
        type: RECORD,
        locate: () =>
          Promise.resolve(
            place.isThere
              ? {
                  path: '/records/r-1',
                  companyId: place.companyId,
                  permission: { module: EAuditModule.Fin04, action: EPermissionAction.View },
                }
              : null,
          ),
        isOpenTo: (viewerId) => Promise.resolve(viewerId === place.openTo),
      });
    });

    it('opens the record where the viewer works, and marks the notice read the first time its recipient opens it', async () => {
      const ceo = await openSession(app, group.people.ceoHoanLong.email);
      const notice = await about({ recipientUserId: ceo.userId });

      expect(await opening(ceo, notice.id)).toEqual({
        result: ENoticeOpening.Open,
        path: '/records/r-1',
        switchTo: null,
        recordLabel: null,
      });
      const readAt = await readAtOf(notice.id);
      expect(readAt).not.toBeNull();

      await opening(ceo, notice.id);
      expect(await readAtOf(notice.id)).toEqual(readAt);
    });

    it('does not mark the notice read when someone else opens it', async () => {
      const notice = await about();

      expect((await opening(admin, notice.id)).result).toBe(ENoticeOpening.Open);
      expect(await readAtOf(notice.id)).toBeNull();
    });

    it('moves to the company of the notice when the viewer works in another one', async () => {
      const notice = await about({ companyId: group.hoanLong.id });
      const elsewhere = await openSession(app, group.people.administrator.email, {
        companyId: group.mindra.id,
      });

      expect(await opening(elsewhere, notice.id)).toMatchObject({
        result: ENoticeOpening.Open,
        switchTo: { id: group.hoanLong.id, name: group.hoanLong.name },
      });
    });

    it('for a notice of no company: stays where the viewer works when that gives the right, else moves to the company with the lowest code that does', async () => {
      const notice = await about({ companyId: null, companyKey: '' });
      const director = await openSession(app, group.people.directorMindra.email);
      await grantRole(app, director.userId, group.hoanLong.id, CompanyRole.REQUESTER);
      const atHoanLong = await openSession(app, group.people.directorMindra.email, {
        companyId: group.hoanLong.id,
      });

      expect((await opening(director, notice.id)).switchTo).toBeNull();
      expect((await opening(atHoanLong, notice.id)).switchTo).toEqual({
        id: group.mindra.id,
        name: group.mindra.name,
      });
      expect((await opening(admin, notice.id)).switchTo).toBeNull();
    });

    it('E7: refuses someone who may see the record at no company, and still marks the notice read', async () => {
      const qc = await openSession(app, group.people.qcHead.email);
      const notice = await about({ recipientUserId: qc.userId });

      expect(await opening(qc, notice.id)).toEqual({
        result: ENoticeOpening.Forbidden,
        path: null,
        switchTo: null,
        recordLabel: null,
      });
      expect(await readAtOf(notice.id)).not.toBeNull();
    });

    it('opens the record without moving for someone the owner of the record lets in without a role there', async () => {
      const qc = await openSession(app, group.people.qcHead.email);
      const notice = await about({ recipientUserId: qc.userId });
      place.openTo = qc.userId;

      expect(await opening(qc, notice.id)).toMatchObject({
        result: ENoticeOpening.Open,
        switchTo: null,
      });
    });

    it('E8: says what the record was when it is no longer there, and still marks the notice read', async () => {
      const notice = await about({ recipientUserId: admin.userId });
      place.isThere = false;

      expect(await opening(admin, notice.id)).toEqual({
        result: ENoticeOpening.Gone,
        path: null,
        switchTo: null,
        recordLabel: 'Đối tác DT00200',
      });
      expect(await readAtOf(notice.id)).not.toBeNull();
    });

    it('opens a page everyone signed in may open without looking at any right', async () => {
      const qc = await openSession(app, group.people.qcHead.email);
      const notice = await seed({
        recipientUserId: qc.userId,
        recordType: MY_PROFILE_RECORD,
        recordId: qc.userId,
        recordLabel: 'Hồ sơ của tôi',
      });

      expect(await opening(qc, notice.id)).toMatchObject({
        result: ENoticeOpening.Open,
        path: '/profile',
        switchTo: null,
      });
    });

    it('answers "not found" for a notice that has nothing to open', async () => {
      const notice = await seed();

      const reply = await app.api.post(`/notices/${notice.id}/opening`, {
        token: admin.token,
        companyId: admin.companyId,
      });

      expect(reply.status).toBe(404);
    });
  });

  describe('the warnings', () => {
    it('A8: warns who may send again of the failed notices whose word to the administrators failed too', async () => {
      const first = await failed({ createdAt: at('09:00') });
      const second = await failed({ createdAt: at('09:20') });
      const sentSince = await seed({ createdAt: at('08:00') });
      for (const source of [first, second, sentSince]) {
        await failed({
          title: 'Không gửi được thông báo cho Kế toán trưởng',
          recipientUserId: group.people.administrator.id,
          companyId: null,
          companyKey: '',
          sourceNoticeId: source.id,
        });
      }
      const ceo = await openSession(app, group.people.ceoHoanLong.email);
      const warningFor = async (session: ISession) =>
        noticeFiltersSchema.parse(
          (await app.api.get('/notices/filters', { token: session.token })).data,
        ).warning;

      expect(await warningFor(admin)).toEqual({ count: 2, since: at('09:00').toISOString() });
      expect(await warningFor(ceo)).toBeNull();
    });

    it('tells an administrator, on the home page, that sending is paused; a silent Lark only after 15 minutes', async () => {
      await seed({ status: ENoticeStatus.Waiting, reason: ENoticeReason.LarkSilent });
      await seed({ status: ENoticeStatus.Retrying, reason: ENoticeReason.DeliveryUnknown });
      const warningFor = async (session: ISession) =>
        larkPauseWarningSchema.parse(
          (await app.api.get('/notices/pause-warning', { token: session.token })).data ?? null,
        );
      const pause = (reason: ENoticeReason, pausedSince: Date) =>
        app.prisma.larkSendState.update({
          where: { id: 1 },
          data: { pausedSince, pauseReason: reason },
        });
      const qc = await openSession(app, group.people.qcHead.email);

      expect(await warningFor(admin)).toBeNull();

      await pause(ENoticeReason.LarkSilent, new Date(Date.now() - 5 * 60_000));
      expect(await warningFor(admin)).toBeNull();

      const since = new Date(Date.now() - 16 * 60_000);
      await pause(ENoticeReason.LarkSilent, since);
      expect(await warningFor(admin)).toEqual({
        since: since.toISOString(),
        reason: ENoticeReason.LarkSilent,
        waitingCount: 2,
      });
      expect(await warningFor(qc)).toBeNull();

      const now = new Date();
      await pause(ENoticeReason.LarkBadCredentials, now);
      expect(await warningFor(admin)).toMatchObject({ reason: ENoticeReason.LarkBadCredentials });
    });
  });
});
