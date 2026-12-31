import { EAuditAction, EAuditModule } from '@finny/shared';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { answerOf, deactivate, PROFILE_ONLY, resign } from './support/resigned';

const WEEK = 'from=2027-01-06&to=2027-01-12';
const LISTS = [`/audit-logs?${WEEK}`, '/audit-logs/filter-options'];
/** With one line by its number: refused before the line is looked for. */
const READS = [...LISTS, '/audit-logs/1'];

describe('FIN-21 UC-02: who may read the audit log', () => {
  let app: ITestApp;
  let group: IGroup;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
  });

  const rejections = (userId: string) =>
    app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Rejected, actorId: userId },
      select: { module: true, companyId: true, after: true },
    });
  const lineCount = (): Promise<number> => app.prisma.auditLog.count();

  it('lets the holders of the View cell of FIN-21 read, and writes no line for it (H63, H65)', async () => {
    const sessions: ISession[] = [
      await openSession(app, group.people.ceoHoanLong.email),
      await openSession(app, group.people.chiefAccountant.email),
      await openSession(app, group.people.directorMindra.email),
    ];
    const before = await lineCount();

    for (const session of sessions) {
      for (const path of LISTS) {
        const reply = await app.api.get(path, { token: session.token });
        expect(reply.status).toBe(200);
      }
    }

    expect(await lineCount()).toBe(before);
  });

  it('answers 401 to a caller who is not logged in, and logs nothing (R40)', async () => {
    const before = await lineCount();

    for (const path of READS) {
      expect((await app.api.get(path)).status).toBe(401);
    }

    expect(await lineCount()).toBe(before);
  });

  it.each(['salesHead', 'administrator'] as const)(
    'refuses %s, who holds no View cell of FIN-21, with one refused line a call (R41, R42, R37)',
    async (person) => {
      const session = await openSession(app, group.people[person].email);

      for (const path of READS) {
        const reply = await app.api.get(path, { token: session.token });
        expect(reply.status).toBe(403);
        expect(reply.body).toMatchObject({ success: false });
        expect(reply.body).not.toHaveProperty('data');
      }

      const lines = await rejections(session.userId);
      expect(lines).toHaveLength(READS.length);
      expect(lines.every(({ module }) => module === EAuditModule.Fin21)).toBe(true);
      expect(lines.every(({ companyId }) => companyId === session.companyId)).toBe(true);
    },
  );

  it('still reads when the working company has stopped operating (H64)', async () => {
    const ceo = await openSession(app, group.people.ceoHoanLong.email);
    await deactivate(app, group.hoanLong);

    for (const path of LISTS) {
      expect((await app.api.get(path, { token: ceo.token })).status).toBe(200);
    }
  });

  it('has no route that changes or removes a line, whoever asks (R33, QT-06)', async () => {
    const line = await app.prisma.auditLog.findFirstOrThrow({ orderBy: { seq: 'desc' } });
    const before = await lineCount();

    for (const person of ['chiefAccountant', 'ceoHoanLong', 'administrator'] as const) {
      const session = await openSession(app, group.people[person].email);
      const calls = [
        app.api.post('/audit-logs', { ...session, body: {} }),
        app.api.put(`/audit-logs/${line.seq}`, { ...session, body: {} }),
        app.api.patch(`/audit-logs/${line.seq}`, { ...session, body: {} }),
        app.api.delete(`/audit-logs/${line.seq}`, session),
      ];
      for (const reply of await Promise.all(calls)) {
        expect([404, 405]).toContain(reply.status);
      }
    }

    const kept = await app.prisma.auditLog.findUniqueOrThrow({ where: { seq: line.seq } });
    expect(kept).toEqual(line);
    // The logins of this test wrote lines of their own; none went away.
    expect(await lineCount()).toBeGreaterThanOrEqual(before);
  });

  it('refuses a person who resigned everywhere (R50)', async () => {
    const { ceoHoanLong } = group.people;
    const ceo = await openSession(app, ceoHoanLong.email);
    await resign(app, ceoHoanLong.id);

    const reply = await app.api.get(`/audit-logs?${WEEK}`, { token: ceo.token });

    expect(answerOf(reply)).toEqual(PROFILE_ONLY);
  });
});
