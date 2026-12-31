import { EApiErrorCode, ELarkLinkSource, ENoticeGroup } from '@finny/shared';
import { CompanyRole, UserStatus } from '@prisma/client';
import { ELarkFailure } from '../src/lark/lark-error';
import { IGroup, ISession, openSession, PASSWORD, setUpGroup } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { larkError } from './support/fake-lark';
import {
  larkLinkCandidateSchema,
  larkLinkStartSchema,
  larkLinkStatusSchema,
  larkUnlinkResultSchema,
} from './support/lark-link-schemas';
import { userDetailSchema } from './support/schemas';

const answerOf = ({ status, code }: IReply): [number, string | undefined] => [status, code];

/** FIN-04 UC-03 "Liên kết tài khoản Lark", through the API, with Lark replaced by `FakeLark`. */
describe('FIN-04 linking a Lark account', () => {
  let app: ITestApp;
  let group: IGroup;
  let qc: ISession;

  /** Step 3: the password again, then the address of Lark's sign-in page; answers its `state`. */
  const start = async (session: ISession, password = PASSWORD): Promise<IReply> =>
    app.api.post('/me/lark-link/start', { token: session.token, confirmPassword: password });
  const stateOf = (reply: IReply): string =>
    new URL(larkLinkStartSchema.parse(reply.data).authorizeUrl).searchParams.get('state') ?? '';
  /** Step 4: the person signed in to Lark as `openId` and came back. */
  const comeBack = async (
    session: ISession,
    openId: string,
    over: Partial<{ state: string; email: string | null; name: string; tenantKey: string }> = {},
  ): Promise<IReply> => {
    const state = over.state ?? stateOf(await start(session));
    const code = `code-${openId}-${Math.random()}`;
    app.lark.addCode(code, {
      openId,
      name: over.name ?? `Lark ${openId}`,
      email: over.email === undefined ? `${openId}@lark.test` : over.email,
      ...(over.tenantKey ? { tenantKey: over.tenantKey } : {}),
    });
    return app.api.post('/me/lark-link/return', { token: session.token, body: { code, state } });
  };
  const confirm = (session: ISession, reply: IReply): Promise<IReply> =>
    app.api.post('/me/lark-link/confirm', {
      token: session.token,
      body: { token: larkLinkCandidateSchema.parse(reply.data).token },
    });
  /** The whole round: sign in to Lark as `openId`, confirm. */
  const link = async (session: ISession, openId: string, name?: string): Promise<IReply> =>
    confirm(session, await comeBack(session, openId, { name }));
  const statusOf = async (session: ISession) =>
    larkLinkStatusSchema.parse((await app.api.get('/me/lark-link', { token: session.token })).data);
  const remove = (session: ISession, body: object = {}, password = PASSWORD): Promise<IReply> =>
    app.api.post('/me/lark-link/remove', { token: session.token, confirmPassword: password, body });
  const noticesOf = (kind: string) =>
    app.prisma.notice.findMany({ where: { kind }, orderBy: { createdAt: 'asc' } });
  const linksOf = (userId: string) =>
    app.prisma.larkLink.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    app.lark.reset();
    group = await setUpGroup(app);
    qc = await openSession(app, group.people.qcHead.email);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  describe('the home page line at the next login (Đăng nhập lần kế tiếp sau khi tự liên kết)', () => {
    it('tells of the link at the first login after it, and at no other', async () => {
      await link(qc, 'ou_1009', 'Trưởng bộ phận QC');
      const [saved] = await linksOf(group.people.qcHead.id);

      expect((await statusOf(qc)).linkedSinceLastLogin).toBeNull();

      const next = await openSession(app, group.people.qcHead.email);
      expect((await statusOf(next)).linkedSinceLastLogin).toEqual({
        displayName: 'Trưởng bộ phận QC',
        at: saved?.confirmedAt?.toISOString(),
      });
      // The session it was linked in stays without the line.
      expect((await statusOf(qc)).linkedSinceLastLogin).toBeNull();

      const later = await openSession(app, group.people.qcHead.email);
      expect((await statusOf(later)).linkedSinceLastLogin).toBeNull();
      expect((await statusOf(next)).linkedSinceLastLogin).not.toBeNull();
    });

    it('tells nothing of a link Finny matched by email, nor once the link is removed', async () => {
      await app.prisma.larkLink.create({
        data: {
          userId: group.people.qcHead.id,
          openId: 'ou_2001',
          unionId: 'on_2001',
          source: ELarkLinkSource.EmailMatch,
          displayName: 'Trưởng bộ phận QC',
        },
      });
      const matched = await openSession(app, group.people.qcHead.email);
      expect((await statusOf(matched)).linkedSinceLastLogin).toBeNull();

      await remove(matched);
      await link(matched, 'ou_1009');
      await remove(matched);
      const next = await openSession(app, group.people.qcHead.email);
      expect(await statusOf(next)).toMatchObject({ link: null, linkedSinceLastLogin: null });
    });
  });

  describe('linking for the first time', () => {
    it('shows "Chưa liên kết" to someone without a link', async () => {
      expect(await statusOf(qc)).toEqual({
        isLarkConnected: true,
        link: null,
        linkedSinceLastLogin: null,
      });
    });

    it('asks for the password again before sending the person to Lark (E8)', async () => {
      const wrong = await start(qc, 'Wrong-passw0rd');
      const right = await start(qc);

      expect(answerOf(wrong)).toEqual([403, EApiErrorCode.PasswordConfirmationWrong]);
      expect(right.status).toBe(200);
      expect(stateOf(right)).not.toBe('');
    });

    it("saves the link as the user's own and tells the Lark account just linked (dòng 11)", async () => {
      const candidate = await comeBack(qc, 'ou_1009', {
        name: 'Trưởng bộ phận QC',
        email: 'qc.lark@mindra.vn',
      });

      expect(larkLinkCandidateSchema.parse(candidate.data)).toMatchObject({
        displayName: 'Trưởng bộ phận QC',
        email: 'qc.lark@mindra.vn',
        openId: 'ou_1009',
        replacesDisplayName: null,
      });

      const saved = await confirm(qc, candidate);

      expect(larkLinkStatusSchema.parse(saved.data).link).toEqual({
        displayName: 'Trưởng bộ phận QC',
        email: 'qc.lark@mindra.vn',
        openId: 'ou_1009',
        source: ELarkLinkSource.Self,
        canSignIn: true,
      });
      expect(await statusOf(qc)).toEqual(larkLinkStatusSchema.parse(saved.data));
      const [told] = await noticesOf('LARK_LINK_CONFIRMED');
      expect(told).toMatchObject({
        group: ENoticeGroup.Info,
        recipientUserId: qc.userId,
        larkAccount: 'on_1009',
        title: 'Finny: tài khoản Lark vừa được liên kết',
        companyId: null,
      });
      // A first link tells no director.
      expect(await noticesOf('CONTROL_LARK_LINK_CHANGED')).toHaveLength(0);
      expect(
        await app.prisma.auditLog.count({ where: { objectType: 'LARK_LINK', action: 'CREATE' } }),
      ).toBe(1);
    });

    it('E7: takes the answer of Lark once, and only from the session that asked', async () => {
      const state = stateOf(await start(qc));
      const other = await openSession(app, group.people.strategyHead.email);

      const fromOther = await comeBack(other, 'ou_1', { state });
      const again = await comeBack(qc, 'ou_1', { state });
      const unknown = await comeBack(qc, 'ou_1', { state: 'never-issued' });

      expect(answerOf(fromOther)).toEqual([409, EApiErrorCode.LarkLinkStateInvalid]);
      // Read once: the try of the other session used it up.
      expect(answerOf(again)).toEqual([409, EApiErrorCode.LarkLinkStateInvalid]);
      expect(answerOf(unknown)).toEqual([409, EApiErrorCode.LarkLinkStateInvalid]);
      expect(await app.prisma.larkLink.count()).toBe(0);
    });

    it('E7: a confirmation works once', async () => {
      const candidate = await comeBack(qc, 'ou_1009');

      expect((await confirm(qc, candidate)).status).toBe(200);
      expect(answerOf(await confirm(qc, candidate))).toEqual([
        409,
        EApiErrorCode.LarkLinkStateInvalid,
      ]);
    });

    it('E2: says so when Lark does not confirm the sign-in', async () => {
      const state = stateOf(await start(qc));

      const reply = await app.api.post('/me/lark-link/return', {
        token: qc.token,
        body: { code: 'unknown-code', state },
      });

      expect(answerOf(reply)).toEqual([409, EApiErrorCode.LarkSignInFailed]);
    });

    it('E5: refuses an account of another organisation', async () => {
      const reply = await comeBack(qc, 'ou_auditor', { tenantKey: 'another-tenant' });

      expect(answerOf(reply)).toEqual([409, EApiErrorCode.LarkAccountOutsideOrganisation]);
    });

    it('E1: without a connection to Lark nothing can be started', async () => {
      app.lark.isConfigured = false;

      expect((await statusOf(qc)).isLarkConnected).toBe(false);
      expect(answerOf(await start(qc))).toEqual([409, EApiErrorCode.LarkNotConnected]);
    });
  });

  describe('an account someone else holds', () => {
    let strategy: ISession;

    beforeEach(async () => {
      strategy = await openSession(app, group.people.strategyHead.email);
    });

    it('E3: refuses an account another user linked themselves, before asking to confirm', async () => {
      await link(strategy, 'ou_shared');

      expect(answerOf(await comeBack(qc, 'ou_shared'))).toEqual([
        409,
        EApiErrorCode.LarkAccountTaken,
      ]);
    });

    it('lets exactly one of two people who confirm the same account at once', async () => {
      const [first, second] = [
        await comeBack(qc, 'ou_shared'),
        await comeBack(strategy, 'ou_shared'),
      ];

      const replies = await Promise.all([confirm(qc, first), confirm(strategy, second)]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.LarkAccountTaken,
      );
      expect(
        await app.prisma.larkLink.count({ where: { openId: 'ou_shared', endedAt: null } }),
      ).toBe(1);
    });

    it('A4: takes over an account that is only matched to someone else by email', async () => {
      await app.prisma.larkLink.create({
        data: {
          userId: strategy.userId,
          openId: 'ou_shared',
          unionId: 'on_shared',
          source: ELarkLinkSource.EmailMatch,
          displayName: 'Lark',
        },
      });

      expect((await link(qc, 'ou_shared')).status).toBe(200);

      const [old] = await linksOf(strategy.userId);
      expect(old).toMatchObject({ endReason: 'TAKEN_OVER' });
      expect(old?.endedAt).not.toBeNull();
      expect((await statusOf(qc)).link?.openId).toBe('ou_shared');
    });

    it('takes over the account of a locked user, whose link stays as history', async () => {
      await link(strategy, 'ou_shared');
      await app.prisma.user.update({
        where: { id: strategy.userId },
        data: { status: UserStatus.LOCKED, lockedAt: new Date() },
      });

      expect((await link(qc, 'ou_shared')).status).toBe(200);
      expect((await linksOf(strategy.userId))[0]).toMatchObject({ endReason: 'TAKEN_OVER' });
    });
  });

  describe('a link that exists', () => {
    it("E4: says the account is already linked when it is the user's own and may sign in", async () => {
      await link(qc, 'ou_1009');

      expect(answerOf(await comeBack(qc, 'ou_1009'))).toEqual([
        409,
        EApiErrorCode.LarkAccountAlreadyLinked,
      ]);
    });

    it("makes an email match the user's own when they confirm that account: no director is told", async () => {
      await app.prisma.larkLink.create({
        data: {
          userId: qc.userId,
          openId: 'ou_1009',
          unionId: 'on_1009',
          source: ELarkLinkSource.EmailMatch,
          displayName: 'Lark',
        },
      });

      const saved = await link(qc, 'ou_1009', 'Trưởng bộ phận QC');

      expect(larkLinkStatusSchema.parse(saved.data).link).toMatchObject({
        source: ELarkLinkSource.Self,
        canSignIn: true,
        displayName: 'Trưởng bộ phận QC',
      });
      expect(await linksOf(qc.userId)).toHaveLength(1);
      expect(await noticesOf('LARK_LINK_CONFIRMED')).toHaveLength(1);
      expect(await noticesOf('CONTROL_LARK_LINK_CHANGED')).toHaveLength(0);
    });

    it('A2: a change tells the old account and the director, and ends the sessions opened through the old account, but not this one', async () => {
      await link(qc, 'ou_old', 'Kế toán trưởng');
      const inLark = await openSession(app, group.people.qcHead.email);
      const inBrowser = await openSession(app, group.people.qcHead.email);
      const sessions = await app.prisma.session.findMany({
        where: { userId: qc.userId, endedAt: null },
        orderBy: { createdAt: 'asc' },
      });
      const [changing, throughLark] = sessions;
      // The session making the change and another one were both opened inside Lark as the old account.
      await app.prisma.session.updateMany({
        where: { id: { in: [changing?.id ?? '', throughLark?.id ?? ''] } },
        data: { larkOpenId: 'ou_old' },
      });

      const candidate = await comeBack(qc, 'ou_new', { name: 'Trưởng bộ phận QC' });
      expect(larkLinkCandidateSchema.parse(candidate.data).replacesDisplayName).toBe(
        'Kế toán trưởng',
      );
      expect((await confirm(qc, candidate)).status).toBe(200);

      const [old, current] = await linksOf(qc.userId);
      expect(old).toMatchObject({ openId: 'ou_old', endReason: 'CHANGED' });
      expect(current).toMatchObject({
        openId: 'ou_new',
        endedAt: null,
        source: ELarkLinkSource.Self,
      });
      const [toOld] = await noticesOf('LARK_LINK_ENDED');
      expect(toOld).toMatchObject({
        recipientUserId: qc.userId,
        larkAccount: 'on_old',
        group: ENoticeGroup.Info,
        title: 'Finny: liên kết tài khoản Lark đã đổi',
      });
      const control = await noticesOf('CONTROL_LARK_LINK_CHANGED');
      expect(control.map(({ recipientUserId }) => recipientUserId)).toEqual([
        group.people.directorMindra.id,
      ]);
      expect(control[0]).toMatchObject({
        group: ENoticeGroup.Control,
        companyId: null,
        sentByRole: CompanyRole.CEO,
        title: 'Finny: thông báo kiểm soát',
      });
      expect(control[0]?.body).toMatch(
        new RegExp(
          `^${group.people.qcHead.name} vừa đổi liên kết tài khoản Lark của mình từ tài khoản Lark của Kế toán trưởng sang tài khoản Lark của Trưởng bộ phận QC lúc \\d{2}:\\d{2} \\d{2}/\\d{2}/\\d{4}\\. Hãy xem lại nếu việc này không theo chỉ đạo$`,
        ),
      );
      // This session goes on; the other one opened through the old account ended; the browser stays.
      expect((await app.api.get('/auth/me', { token: qc.token })).status).toBe(200);
      expect((await app.api.get('/auth/me', { token: inLark.token })).status).toBe(401);
      expect((await app.api.get('/auth/me', { token: inBrowser.token })).status).toBe(200);
      expect(
        await app.prisma.session.findUniqueOrThrow({ where: { id: throughLark?.id ?? '' } }),
      ).toMatchObject({ endReason: 'LARK_LINK_CHANGED' });
    });

    it('a CEO who changes their own link is not told: the next CEO is (A2)', async () => {
      const director = await openSession(app, group.people.directorMindra.email);
      await link(director, 'ou_old');

      await link(director, 'ou_new');

      const control = await noticesOf('CONTROL_LARK_LINK_CHANGED');
      expect(control.map(({ recipientUserId }) => recipientUserId)).toEqual([
        group.people.ceoHoanLong.id,
      ]);
      const [toOld] = await noticesOf('LARK_LINK_ENDED');
      expect(toOld?.body).toMatch(/Nếu không phải bạn làm, hãy báo ngay quản trị viên$/);
    });
  });

  it('a lock takes the right to sign in away from the link, which still receives notices; confirming it again gives it back', async () => {
    await link(qc, 'ou_1009');
    const admin = await openSession(app, group.people.administrator.email);

    const locked = await app.api.post(`/users/${qc.userId}/lock`, {
      token: admin.token,
      companyId: admin.companyId,
    });

    expect(locked.status).toBeLessThan(300);
    expect((await linksOf(qc.userId))[0]).toMatchObject({
      canSignIn: false,
      endedAt: null,
      source: ELarkLinkSource.Self,
    });

    await app.prisma.user.update({
      where: { id: qc.userId },
      data: { status: UserStatus.ACTIVE, lockedAt: null },
    });
    const back = await openSession(app, group.people.qcHead.email);
    // The same account is no longer "already linked": it has to be confirmed again.
    const saved = await link(back, 'ou_1009');

    expect(larkLinkStatusSchema.parse(saved.data).link).toMatchObject({ canSignIn: true });
    expect(await linksOf(qc.userId)).toHaveLength(1);
  });

  describe('removing a link', () => {
    it('A5: the user removes their own link with their password; the old account and the director are told', async () => {
      await link(qc, 'ou_1009');

      const wrong = await remove(qc, {}, 'Wrong-passw0rd');
      const reply = await remove(qc);

      expect(answerOf(wrong)).toEqual([403, EApiErrorCode.PasswordConfirmationWrong]);
      expect(larkUnlinkResultSchema.parse(reply.data)).toEqual({ hasLoggedOutPhones: null });
      expect(await statusOf(qc)).toMatchObject({ isLarkConnected: true, link: null });
      expect((await linksOf(qc.userId))[0]).toMatchObject({ endReason: 'UNLINKED_BY_SELF' });
      expect((await noticesOf('LARK_LINK_ENDED'))[0]?.larkAccount).toBe('on_1009');
      expect((await noticesOf('CONTROL_LARK_LINK_CHANGED'))[0]?.body).toMatch(
        new RegExp(`^${group.people.qcHead.name} vừa gỡ liên kết tài khoản Lark của mình lúc `),
      );
      expect(app.lark.loggedOut).toEqual([]);
    });

    it('signs the account out of its phones when asked; E12 when Lark does not do it', async () => {
      await link(qc, 'ou_1009');
      const done = await remove(qc, { shouldLogoutPhones: true });
      await link(qc, 'ou_1010');
      app.lark.logoutFailure = larkError(ELarkFailure.Silent);
      const notDone = await remove(qc, { shouldLogoutPhones: true });

      expect(larkUnlinkResultSchema.parse(done.data)).toEqual({ hasLoggedOutPhones: true });
      expect(app.lark.loggedOut).toEqual(['ou_1009']);
      expect(larkUnlinkResultSchema.parse(notDone.data)).toEqual({ hasLoggedOutPhones: false });
      // The link is removed whatever Lark answered.
      expect((await statusOf(qc)).link).toBeNull();
    });

    it('E10: says someone else did it when there is no link any more', async () => {
      expect(answerOf(await remove(qc))).toEqual([409, EApiErrorCode.LarkLinkChanged]);
    });

    describe('by an administrator (FIN-01 "Luồng gỡ liên kết Lark")', () => {
      let admin: ISession;
      const removeFor = (session: ISession, userId: string): Promise<IReply> =>
        app.api.post(`/users/${userId}/lark-link/remove`, {
          token: session.token,
          companyId: session.companyId,
          body: {},
        });

      beforeEach(async () => {
        admin = await openSession(app, group.people.administrator.email);
        await link(qc, 'ou_1009');
      });

      it('shows the link on the page of the user, with "Gỡ liên kết Lark" for who may remove it', async () => {
        const pageOf = async (session: ISession, userId: string) =>
          userDetailSchema.parse(
            (
              await app.api.get(`/users/${userId}`, {
                token: session.token,
                companyId: session.companyId,
              })
            ).data,
          );

        const linked = await pageOf(admin, qc.userId);
        expect(linked.larkLink).toMatchObject({
          openId: 'ou_1009',
          source: ELarkLinkSource.Self,
          canSignIn: true,
        });
        expect(linked.actions.canRemoveLarkLink).toBe(true);
        // Their own link is removed on the screen of FIN-04, not here.
        expect((await pageOf(admin, admin.userId)).actions.canRemoveLarkLink).toBe(false);

        await removeFor(admin, qc.userId);
        const unlinked = await pageOf(admin, qc.userId);
        expect(unlinked.larkLink).toBeNull();
        expect(unlinked.actions.canRemoveLarkLink).toBe(false);
      });

      it('removes the link of someone else without a password, and the notice names the administrator', async () => {
        const reply = await removeFor(admin, qc.userId);

        expect(reply.status).toBe(200);
        expect((await linksOf(qc.userId))[0]).toMatchObject({ endReason: 'UNLINKED_BY_ADMIN' });
        const [control] = await noticesOf('CONTROL_LARK_LINK_CHANGED');
        expect(control?.body).toMatch(
          new RegExp(
            `^${group.people.administrator.name} \\(.+\\) vừa gỡ liên kết tài khoản Lark của ${group.people.qcHead.name} lúc `,
          ),
        );
        expect(await noticesOf('LARK_LINK_ENDED')).toHaveLength(1);
      });

      it('refuses who does not hold Delete of FIN-04', async () => {
        const ceo = await openSession(app, group.people.directorMindra.email);

        expect(answerOf(await removeFor(ceo, qc.userId))).toEqual([
          403,
          EApiErrorCode.PermissionDenied,
        ]);
        expect((await statusOf(qc)).link).not.toBeNull();
      });

      it("does not remove the administrator's own link here, and says so when there is none", async () => {
        expect((await removeFor(admin, admin.userId)).status).toBe(404);
        await removeFor(admin, qc.userId);
        expect(answerOf(await removeFor(admin, qc.userId))).toEqual([
          409,
          EApiErrorCode.LarkLinkChanged,
        ]);
      });
    });
  });
});
