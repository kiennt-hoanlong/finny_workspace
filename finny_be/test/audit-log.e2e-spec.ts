import { randomUUID } from 'node:crypto';
import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditScreen,
  EAuditRejectionReason,
  EAuditSource,
} from '@finny/shared';
import { AuditLog, Prisma } from '@prisma/client';
import { PiiCipherService } from '../src/common/crypto/pii-cipher.service';
import { IAuditContext } from '../src/common/interfaces/audit-context.interface';
import {
  findBrokenAuditLine,
  IAuditLine,
  IJsonObject,
} from '../src/modules/audit-log/audit-log.rules';
import { AuditLogService, IAuditEntry } from '../src/modules/audit-log/audit-log.service';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const CITIZEN_ID = '001099012345';

describe('audit log', () => {
  let app: ITestApp;
  let audit: AuditLogService;
  let cipher: PiiCipherService;
  let actorId: string;
  let companyId: string;

  const context = (overrides: Partial<IAuditContext> = {}): IAuditContext => ({
    source: EAuditSource.User,
    actorId,
    companyId,
    ip: '113.190.25.14',
    userAgent: 'Chrome on Windows',
    traceId: randomUUID(),
    runBy: null,
    ...overrides,
  });

  const entry = (overrides: Partial<IAuditEntry> = {}): IAuditEntry => ({
    action: EAuditAction.Update,
    module: EAuditModule.Fin01,
    objectType: EAuditObjectType.User,
    objectId: actorId,
    companyId,
    before: { name: 'Old' },
    after: { name: 'New' },
    ...overrides,
  });

  const createUser = async (): Promise<string> => {
    const user = await app.prisma.user.create({
      data: { email: `${randomUUID()}@example.com`, name: 'Ada', passwordHash: 'not-a-hash' },
      select: { id: true },
    });
    return user.id;
  };

  const createCompany = async (parentCompanyId: string | null): Promise<string> => {
    const company = await app.prisma.company.create({
      data: { code: randomUUID().slice(0, 8), name: 'Company', parentCompanyId },
      select: { id: true },
    });
    return company.id;
  };

  /** One save: a product and the line that records it, the way a service writes both. */
  const saveProduct = (
    name: string,
    auditEntry: IAuditEntry = entry(),
    auditContext: IAuditContext = context(),
  ): Promise<void> =>
    app.prisma.$transaction(async (tx) => {
      await tx.product.create({ data: { name, price: 10 } });
      await audit.record(tx, auditContext, auditEntry);
    });

  const lines = (): Promise<AuditLog[]> =>
    app.prisma.auditLog.findMany({ orderBy: { seq: 'asc' } });

  const lastLine = async (): Promise<AuditLog> => {
    const line = await app.prisma.auditLog.findFirst({ orderBy: { seq: 'desc' } });
    if (!line) {
      throw new Error('The audit log is empty');
    }
    return line;
  };

  /** The stored lines in the shape the chain check reads. */
  const chain = async (): Promise<IAuditLine[]> =>
    (await lines()).map((line) => ({
      ...line,
      action: line.action as EAuditAction,
      objectType: line.objectType as EAuditObjectType,
      before: line.before as IJsonObject | null,
      after: line.after as IJsonObject | null,
    }));

  /** A text value stored under `path` in the before or after value of a line. */
  const storedText = (values: Prisma.JsonValue, ...path: string[]): string => {
    let value: Prisma.JsonValue | undefined = values;
    for (const field of path) {
      value =
        typeof value === 'object' && value !== null && !Array.isArray(value)
          ? value[field]
          : undefined;
    }
    if (typeof value !== 'string') {
      throw new Error(`No text is stored under ${path.join('.')}`);
    }
    return value;
  };

  /** Runs `work` with the append-only trigger off: the only way to forge a line, even in a test. */
  const withoutAppendOnlyTrigger = async (work: () => Promise<unknown>): Promise<void> => {
    await app.prisma.$executeRaw`ALTER TABLE "audit_logs" DISABLE TRIGGER "audit_logs_append_only"`;
    try {
      await work();
    } finally {
      await app.prisma
        .$executeRaw`ALTER TABLE "audit_logs" ENABLE TRIGGER "audit_logs_append_only"`;
    }
  };

  beforeAll(async () => {
    app = await startApp();
    audit = app.get(AuditLogService);
    cipher = app.get(PiiCipherService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    actorId = await createUser();
    companyId = await createCompany(null);
  });

  afterAll(() => app.close());

  describe('a line', () => {
    it('records who did what to which record, from where, and is numbered and hashed', async () => {
      const auditContext = context();
      const startedAt = Date.now();

      await saveProduct('Pen', entry(), auditContext);

      const line = await lastLine();
      expect(line).toMatchObject({
        seq: 1,
        companyId,
        relatedCompanyIds: [],
        actorId,
        runBy: null,
        action: EAuditAction.Update,
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.User,
        objectId: actorId,
        before: { name: 'Old' },
        after: { name: 'New' },
        ip: '113.190.25.14',
        userAgent: 'Chrome on Windows',
        traceId: auditContext.traceId,
        source: EAuditSource.User,
      });
      expect(line.hash).toMatch(/^[0-9a-f]{64}$/);
      expect(line.occurredAt.getTime()).toBeGreaterThanOrEqual(startedAt - 1000);
      expect(line.occurredAt.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    });

    it('is saved together with the change it records', async () => {
      await saveProduct('Pen');

      await expect(app.prisma.product.count({ where: { name: 'Pen' } })).resolves.toBe(1);
      await expect(app.prisma.auditLog.count()).resolves.toBe(1);
    });

    it('is written once per record an operation touches, all under one trace id', async () => {
      const auditContext = context();
      const others = [await createUser(), await createUser()];

      await app.prisma.$transaction((tx) =>
        audit.record(
          tx,
          auditContext,
          [actorId, ...others].map((objectId) => entry({ objectId })),
        ),
      );

      const written = await lines();
      expect(written.map((line) => line.seq)).toEqual([1, 2, 3]);
      expect(written.map((line) => line.objectId)).toEqual([actorId, ...others]);
      expect(new Set(written.map((line) => line.traceId))).toEqual(new Set([auditContext.traceId]));
    });

    it.each([
      [EAuditAction.Create, null, { name: 'New' }],
      [EAuditAction.Update, { name: 'Old' }, { name: 'New' }],
      [EAuditAction.Delete, { name: 'Old' }, null],
    ])('of %s keeps the values that action has', async (action, before, after) => {
      await saveProduct('Pen', entry({ action }));

      expect(await lastLine()).toMatchObject({ before, after });
    });

    it('of a login has no values, no record and no module, whatever was passed', async () => {
      await saveProduct(
        'Pen',
        entry({ action: EAuditAction.Login, relatedCompanyIds: [companyId] }),
      );

      expect(await lastLine()).toMatchObject({
        action: EAuditAction.Login,
        before: null,
        after: null,
        objectId: null,
        module: null,
        companyId: null,
        relatedCompanyIds: [],
      });
    });

    it('written by the system on its own names no person, address or device', async () => {
      await saveProduct(
        'Pen',
        entry(),
        context({ source: EAuditSource.Schedule, actorId: null, ip: null, userAgent: null }),
      );

      expect(await lastLine()).toMatchObject({
        source: EAuditSource.Schedule,
        actorId: null,
        ip: null,
        userAgent: null,
      });
    });

    it('about shared data names no company, and can list the companies a user account touches', async () => {
      const subsidiaryId = await createCompany(companyId);

      await saveProduct(
        'Pen',
        entry({ companyId: null, relatedCompanyIds: [companyId, subsidiaryId] }),
      );

      expect(await lastLine()).toMatchObject({
        companyId: null,
        relatedCompanyIds: [companyId, subsidiaryId],
      });
    });

    it('stays when the record it is about is deleted, with every value the record had', async () => {
      const targetId = await createUser();
      await app.prisma.$transaction((tx) =>
        audit.record(
          tx,
          context(),
          entry({ action: EAuditAction.Create, objectId: targetId, after: { name: 'Ada' } }),
        ),
      );

      await app.prisma.$transaction(async (tx) => {
        const removed = await tx.user.delete({
          where: { id: targetId },
          select: { id: true, name: true, email: true },
        });
        await audit.record(
          tx,
          context(),
          entry({ action: EAuditAction.Delete, objectId: targetId, before: removed }),
        );
      });

      const kept = await app.prisma.auditLog.findMany({
        where: { objectId: targetId },
        orderBy: { seq: 'asc' },
      });
      expect(kept.map((line) => line.action)).toEqual([EAuditAction.Create, EAuditAction.Delete]);
      expect(kept[1]?.before).toMatchObject({ id: targetId, name: 'Ada' });
    });
  });

  describe('a refused attempt', () => {
    it('gets a line of its own although no data changed', async () => {
      const productsBefore = await app.prisma.product.count();

      await audit.recordRejection(context(), {
        path: 'POST /api/v1/users/u-1/roles',
        attempted: 'Assign the accountant role to oneself',
        reason: EAuditRejectionReason.HardLock,
      });

      expect(await lastLine()).toMatchObject({
        action: EAuditAction.Rejected,
        objectType: EAuditObjectType.Screen,
        objectId: null,
        companyId,
        actorId,
        before: null,
        after: {
          path: 'POST /api/v1/users/u-1/roles',
          attempted: 'Assign the accountant role to oneself',
          reason: EAuditRejectionReason.HardLock,
        },
      });
      await expect(app.prisma.product.count()).resolves.toBe(productsBefore);
    });

    it('names the record and the company of what was blocked when there is one', async () => {
      const subsidiaryId = await createCompany(companyId);

      await audit.recordRejection(context(), {
        path: 'DELETE /api/v1/users/u-1',
        attempted: 'Lock the last administrator',
        reason: EAuditRejectionReason.LastHolder,
        module: EAuditModule.Fin01,
        objectType: EAuditObjectType.User,
        objectId: actorId,
        companyId: subsidiaryId,
      });

      expect(await lastLine()).toMatchObject({
        objectType: EAuditObjectType.User,
        objectId: actorId,
        companyId: subsidiaryId,
        module: EAuditModule.Fin01,
      });
    });
  });

  describe('secrets and personal data', () => {
    it('never stores a password, a token or a credential', async () => {
      await saveProduct(
        'Pen',
        entry({
          before: { email: 'ada@example.com', passwordHash: 'argon2-hash' },
          after: {
            email: 'ada@example.com',
            passwordHash: 'argon2-other',
            session: { id: 's-1', refreshTokenHash: 'sha' },
          },
        }),
      );

      const line = await lastLine();
      expect(line.before).toEqual({ email: 'ada@example.com' });
      expect(line.after).toEqual({ email: 'ada@example.com', session: { id: 's-1' } });
    });

    it('stores personal data in full but encrypted: unreadable in the database, exact once decrypted', async () => {
      const personal = {
        citizenId: CITIZEN_ID,
        personalTaxCode: '8012345678',
        socialInsuranceNo: '0123456789',
        bankAccountNo: '19034567890123',
      };

      await saveProduct(
        'Pen',
        entry({
          objectType: EAuditObjectType.Employee,
          before: { fullName: 'Ada', ...personal },
          after: { fullName: 'Ada', request: { newAccountNo: '444455556666' } },
        }),
      );

      const [raw] = await app.prisma.$queryRaw<{ line: string }[]>`
        SELECT row_to_json(l)::text AS line FROM "audit_logs" l ORDER BY "seq" DESC LIMIT 1`;
      for (const value of [...Object.values(personal), '444455556666']) {
        expect(raw?.line).not.toContain(value);
      }

      const line = await lastLine();
      expect(storedText(line.before, 'fullName')).toBe('Ada');
      for (const [field, value] of Object.entries(personal)) {
        expect(cipher.decrypt(storedText(line.before, field))).toBe(value);
      }
      expect(cipher.decrypt(storedText(line.after, 'request', 'newAccountNo'))).toBe(
        '444455556666',
      );
    });

    it('stores the same number differently in two lines', async () => {
      await saveProduct('Pen', entry({ after: { citizenId: CITIZEN_ID } }));
      await saveProduct('Ink', entry({ after: { citizenId: CITIZEN_ID } }));

      const stored = (await lines()).map((line) => storedText(line.after, 'citizenId'));
      expect(stored[0]).not.toBe(stored[1]);
      expect(stored.map((value) => cipher.decrypt(value))).toEqual([CITIZEN_ID, CITIZEN_ID]);
    });

    it('refuses to decrypt a stored value that was changed', async () => {
      await saveProduct('Pen', entry({ after: { citizenId: CITIZEN_ID } }));
      const stored = storedText((await lastLine()).after, 'citizenId');
      const forged = `${stored.slice(0, -1)}${stored.endsWith('A') ? 'B' : 'A'}`;

      await withoutAppendOnlyTrigger(
        () => app.prisma.$executeRaw`
          UPDATE "audit_logs" SET "after" = jsonb_build_object('citizenId', ${forged}::text)`,
      );

      const read = storedText((await lastLine()).after, 'citizenId');
      expect(read).toBe(forged);
      expect(() => cipher.decrypt(read)).toThrow();
    });
  });

  describe('the numbering and the chain', () => {
    it('FIN-21 US-01 E16 chains the lines of the release before with those written now', async () => {
      // As the release before wrote them: a login about the session, a print logged as an export,
      // an export about the record, a cash source with its account number as typed.
      await saveProduct(
        'a',
        entry({ action: EAuditAction.Login, objectType: EAuditObjectType.Session }),
      );
      await saveProduct(
        'b',
        entry({
          action: EAuditAction.Export,
          objectType: EAuditObjectType.Screen,
          objectId: null,
          after: { screen: 'access-review' },
        }),
      );
      await saveProduct(
        'c',
        entry({
          action: EAuditAction.Export,
          objectType: EAuditObjectType.Account,
          objectId: null,
        }),
      );
      // As this release writes them.
      await saveProduct(
        'd',
        entry({ action: EAuditAction.Login, objectType: EAuditObjectType.User }),
      );
      await saveProduct(
        'e',
        entry({ action: EAuditAction.Logout, objectType: EAuditObjectType.User }),
      );
      await saveProduct(
        'f',
        entry({
          action: EAuditAction.Print,
          objectType: EAuditObjectType.Screen,
          objectId: null,
          after: { screen: EAuditScreen.AccessReview },
        }),
      );
      await saveProduct(
        'g',
        entry({
          objectType: EAuditObjectType.CashSource,
          before: { accountNumber: '0011009876543' },
          after: { accountNumber: '0011001234567' },
        }),
      );

      const written = await chain();
      expect(written.map((line) => [line.action, line.objectType])).toEqual([
        [EAuditAction.Login, EAuditObjectType.Session],
        [EAuditAction.Export, EAuditObjectType.Screen],
        [EAuditAction.Export, EAuditObjectType.Account],
        [EAuditAction.Login, EAuditObjectType.User],
        [EAuditAction.Logout, EAuditObjectType.User],
        [EAuditAction.Print, EAuditObjectType.Screen],
        [EAuditAction.Update, EAuditObjectType.CashSource],
      ]);
      expect(findBrokenAuditLine(written, '')).toBeNull();
      // The last line holds neither number in a readable form.
      expect(JSON.stringify(written.at(-1))).not.toMatch(/0011009876543|0011001234567/);
    });

    it('chains every line to the one before it, encrypted values included', async () => {
      for (const name of ['a', 'b', 'c', 'd']) {
        await saveProduct(name);
      }
      await saveProduct('e', entry({ after: { citizenId: CITIZEN_ID } }));

      const written = await chain();
      expect(written.map((line) => line.seq)).toEqual([1, 2, 3, 4, 5]);
      expect(findBrokenAuditLine(written, '')).toBeNull();
      await expect(
        app.prisma.auditLogHead.findUniqueOrThrow({ where: { id: 1 } }),
      ).resolves.toMatchObject({ lastSeq: 5, lastHash: written[4]?.hash });
    });

    it('shows which line was changed behind the back of the application', async () => {
      for (const name of ['a', 'b', 'c', 'd', 'e']) {
        await saveProduct(name);
      }

      await withoutAppendOnlyTrigger(
        () => app.prisma.$executeRaw`
          UPDATE "audit_logs" SET "after" = '{"name":"Forged"}'::jsonb WHERE "seq" = 3`,
      );

      expect(findBrokenAuditLine(await chain(), '')).toBe(3);
    });

    it('gives 20 saves made at the same moment 20 consecutive numbers and an unbroken chain', async () => {
      await Promise.all(Array.from({ length: 20 }, (_, index) => saveProduct(`p-${index}`)));

      const written = await chain();
      expect(written.map((line) => line.seq)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
      expect(findBrokenAuditLine(written, '')).toBeNull();
      await expect(app.prisma.product.count()).resolves.toBe(20);
    });

    it('keeps the numbering and the chain when the saves are serializable transactions that collide', async () => {
      await Promise.all(
        Array.from({ length: 5 }, (_, index) =>
          app.prisma.serializable(async (tx) => {
            await tx.product.create({ data: { name: `s-${index}`, price: 10 } });
            await audit.record(tx, context(), entry());
          }),
        ),
      );

      const written = await chain();
      expect(written.map((line) => line.seq)).toEqual([1, 2, 3, 4, 5]);
      expect(findBrokenAuditLine(written, '')).toBeNull();
    });

    it('numbers and chains the lines of a save that records twice', async () => {
      await app.prisma.$transaction(async (tx) => {
        await audit.record(tx, context(), entry());
        await audit.record(tx, context(), [entry(), entry()]);
      });

      const written = await chain();
      expect(written.map((line) => line.seq)).toEqual([1, 2, 3]);
      expect(findBrokenAuditLine(written, '')).toBeNull();
    });

    it('skips no number when a save is rolled back', async () => {
      await saveProduct('first');

      await expect(
        app.prisma.$transaction(async (tx) => {
          await audit.record(tx, context(), entry());
          throw new Error('The business change failed after the line was written');
        }),
      ).rejects.toThrow('The business change failed');
      await saveProduct('second');

      const written = await chain();
      expect(written.map((line) => line.seq)).toEqual([1, 2]);
      expect(findBrokenAuditLine(written, '')).toBeNull();
    });
  });

  describe('a line that cannot be written', () => {
    it.each([
      ['an action that is not in the list', { action: 'RENAME' as EAuditAction }],
      ['a kind of record that is not in the list', { objectType: 'INVOICE' as EAuditObjectType }],
      ['no kind of record', { objectType: undefined as unknown as EAuditObjectType }],
    ])('takes the whole save down with it: %s', async (_name, invalid) => {
      await expect(saveProduct('Pen', entry(invalid))).rejects.toThrow(/audit/i);

      await expect(app.prisma.product.count()).resolves.toBe(0);
      await expect(app.prisma.auditLog.count()).resolves.toBe(0);
      await expect(
        app.prisma.auditLogHead.findUniqueOrThrow({ where: { id: 1 } }),
      ).resolves.toMatchObject({ lastSeq: 0 });
    });
  });

  describe('nobody', () => {
    beforeEach(() => saveProduct('Pen'));

    it('changes a line: the database refuses the update', async () => {
      await expect(
        app.prisma.$executeRaw`UPDATE "audit_logs" SET "action" = 'DELETE' WHERE "seq" = 1`,
      ).rejects.toThrow(/append only/);
      await expect(
        app.prisma.auditLog.update({ where: { seq: 1 }, data: { actorId: null } }),
      ).rejects.toThrow();

      expect(await lastLine()).toMatchObject({ action: EAuditAction.Update, actorId });
    });

    it('removes a line: the database refuses the delete', async () => {
      await expect(
        app.prisma.$executeRaw`DELETE FROM "audit_logs" WHERE "seq" = 1`,
      ).rejects.toThrow(/append only/);
      await expect(app.prisma.auditLog.deleteMany()).rejects.toThrow();

      await expect(app.prisma.auditLog.count()).resolves.toBe(1);
    });

    it('empties the log: the database refuses the truncate, also one that cascades from users', async () => {
      await expect(app.prisma.$executeRaw`TRUNCATE TABLE "audit_logs"`).rejects.toThrow(
        /append only/,
      );
      await expect(app.prisma.$executeRaw`TRUNCATE TABLE "users" CASCADE`).rejects.toThrow(
        /append only/,
      );

      await expect(app.prisma.auditLog.count()).resolves.toBe(1);
    });
  });
});
