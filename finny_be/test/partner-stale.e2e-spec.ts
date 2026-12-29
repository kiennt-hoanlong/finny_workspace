import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerStatus,
  IPartner,
  IPartnerBankAccount,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { createCompany, grantRole, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import { bankSchema, partnerBankAccountSchema, partnerSchema } from './support/schemas';

const settingRowSchema = z.object({
  company: z.object({ code: z.string() }),
  saved: z.object({ payableCreditDays: z.number().nullable() }).nullable(),
  updatedAt: z.iso.datetime().nullable(),
});

const refusalSchema = z.object({ code: z.string(), mentions: z.array(z.string()).default([]) });

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

/** "Hai người sửa cùng lúc" (FIN-03 mục 6; FIN-01 mục 6 dòng 7 và 12). */
describe('FIN-03 mục 6: a partner, a bank account or a setting someone changed meanwhile', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let mindra: IWorkingCompany;
  /** Whose save or deletion is asked about. */
  let caller: ICompanyActor;
  /** Who got there first: an accountant at both companies. */
  let other: ICompanyActor;
  let partner: IPartner;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const patch = (path: string, body: object, actor = caller): Promise<IReply> =>
    app.api.patch(path, { ...as(actor), body });

  const readPartner = async (): Promise<IPartner> =>
    partnerSchema.parse((await app.api.get(`/partners/${partner.id}`, as(caller))).data);

  /** The refusal, with the time it names checked and left out. */
  const refusalOf = (reply: IReply): { status: number; code: string; mentions: string[] } => {
    const { code, mentions } = refusalSchema.parse(reply.body);
    const when = mentions.at(-1) ?? '';
    expect(z.iso.datetime().safeParse(when).success).toBe(true);
    return { status: reply.status, code, mentions: mentions.slice(0, -1) };
  };

  const countLines = (
    objectType: EAuditObjectType,
    action: EAuditAction,
    objectId?: string,
  ): Promise<number> => app.prisma.auditLog.count({ where: { objectType, action, objectId } });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    mindra = await createCompany(app, { code: 'MD', name: 'Công ty Mindra' });
    caller = await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
    await grantRole(app, caller.user.id, mindra.id, CompanyRole.CHIEF_ACCOUNTANT);
    other = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT], { name: 'Trần Thị B' });
    await grantRole(app, other.user.id, mindra.id, CompanyRole.ACCOUNTANT);
    const created = await app.api.post('/partners', {
      ...as(caller),
      body: partnerBody({ code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' }),
    });
    partner = partnerSchema.parse(created.data);
  });

  afterAll(() => app.close());

  describe('a partner', () => {
    const path = (): string => `/partners/${partner.id}`;

    it('names who saved it first, their role and when, and saves nothing (MSG-CHUNG-02)', async () => {
      const read = await readPartner();
      expect((await patch(path(), { phone: '0901234567' }, other)).status).toBe(200);

      const reply = await patch(path(), {
        phone: '0987654321',
        expectedUpdatedAt: read.updatedAt,
      });

      expect(refusalOf(reply)).toEqual({
        status: 409,
        code: EApiErrorCode.ChangedSinceRead,
        mentions: ['Trần Thị B', ECompanyRole.Accountant],
      });
      expect((await readPartner()).phone).toBe('0901234567');
    });

    it('names no role of someone who holds two at the working company', async () => {
      const read = await readPartner();
      await grantRole(app, other.user.id, hoanLong.id, CompanyRole.CASHIER);
      expect((await patch(path(), { phone: '0901234567' }, other)).status).toBe(200);

      const reply = await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt });

      expect(refusalOf(reply).mentions).toEqual(['Trần Thị B', '']);
    });

    it('names who removed an alias of it: that saves the partner too', async () => {
      const aliases = `${path()}/aliases`;
      const body = { name: 'Minh An' };
      expect((await app.api.post(aliases, { ...as(caller), body })).status).toBe(200);
      const read = await readPartner();
      const removal = await app.api.post(`${aliases}/remove`, { ...as(other), body });
      expect(removal.status).toBe(200);

      const reply = await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt });

      expect(refusalOf(reply)).toMatchObject({
        code: EApiErrorCode.ChangedSinceRead,
        mentions: ['Trần Thị B', ECompanyRole.Accountant],
      });
    });

    it('tells the caller they changed it in another tab (MSG-CHUNG-03)', async () => {
      const read = await readPartner();
      expect((await patch(path(), { phone: '0901234567' })).status).toBe(200);

      const reply = await patch(path(), {
        phone: '0987654321',
        expectedUpdatedAt: read.updatedAt,
      });

      expect(refusalOf(reply)).toEqual({
        status: 409,
        code: EApiErrorCode.ChangedSinceReadByYou,
        mentions: [],
      });
      expect((await readPartner()).phone).toBe('0901234567');
    });

    it('answers the same save sent again as saved, and writes it once', async () => {
      const group = await app.api.post('/partner-groups', {
        ...as(caller),
        body: { code: 'VT', name: 'Vật tư' },
      });
      const { id: groupId } = z.object({ id: z.uuid() }).parse(group.data);
      const read = await readPartner();
      const save = {
        phone: '0901234567',
        note: null,
        groupIds: [groupId],
        expectedUpdatedAt: read.updatedAt,
      };

      const first = await patch(path(), save);
      const again = await patch(path(), save);

      expect([first.status, again.status]).toEqual([200, 200]);
      expect(partnerSchema.parse(again.data)).toEqual(partnerSchema.parse(first.data));
      expect(await countLines(EAuditObjectType.Partner, EAuditAction.Update, partner.id)).toBe(1);
      // Another group is another save.
      const without = await patch(path(), { groupIds: [], expectedUpdatedAt: read.updatedAt });
      expect(without.code).toBe(EApiErrorCode.ChangedSinceReadByYou);
    });

    it('writes one save pressed twice at once a single time', async () => {
      for (let round = 1; round <= ROUNDS; round += 1) {
        const { updatedAt } = await readPartner();
        const save = { note: `Lần ${round}`, expectedUpdatedAt: updatedAt };

        const replies = await Promise.all([patch(path(), save), patch(path(), save)]);

        expect(replies.map(({ status }) => status)).toEqual([200, 200]);
        expect(await countLines(EAuditObjectType.Partner, EAuditAction.Update, partner.id)).toBe(
          round,
        );
      }
    });

    it('tells "Ngừng dùng" that someone else did it first (MSG-CHUNG-04)', async () => {
      const read = await readPartner();
      const stop = { status: EPartnerStatus.Inactive, expectedUpdatedAt: read.updatedAt };
      expect((await patch(path(), stop, other)).status).toBe(200);

      const second = await patch(path(), stop);
      // Their own press sent again finds it done.
      const again = await patch(path(), stop, other);

      expect([second.status, second.code]).toEqual([409, EApiErrorCode.DoneBySomeoneElse]);
      expect(again.status).toBe(200);
      expect(await countLines(EAuditObjectType.Partner, EAuditAction.Update, partner.id)).toBe(1);
    });

    it('names who deleted it to whoever still writes to it (MSG-CHUNG-10)', async () => {
      const read = await readPartner();
      expect((await app.api.delete(path(), as(other))).status).toBe(204);

      const replies = [
        await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt }),
        await app.api.delete(path(), as(caller)),
        await app.api.post(`${path()}/aliases/remove`, { ...as(caller), body: { name: 'A' } }),
        await app.api.post(`${path()}/code-changes`, {
          ...as(caller),
          body: { newCode: 'DT-MA', reason: 'Đổi theo mã MISA' },
        }),
        await app.api.put(`${path()}/company-settings/${hoanLong.id}`, {
          ...as(caller),
          body: { payableCreditDays: 45 },
        }),
      ];

      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => ({
          status: 409,
          code: EApiErrorCode.PartnerRemoved,
          mentions: ['DT00125', 'Trần Thị B', ECompanyRole.Accountant],
        })),
      );
      // Reading it still finds nothing.
      expect((await app.api.get(path(), as(caller))).status).toBe(404);
    });

    it('answers a deletion sent again by the same person as done, and logs it once', async () => {
      const first = await app.api.delete(path(), as(caller));
      const again = await app.api.delete(path(), as(caller));

      expect([first.status, again.status]).toEqual([204, 204]);
      expect(await countLines(EAuditObjectType.Partner, EAuditAction.Delete, partner.id)).toBe(1);
    });

    it('names the partner kept when it was merged meanwhile (MSG-CHUNG-05)', async () => {
      const created = await app.api.post('/partners', {
        ...as(caller),
        body: partnerBody({ code: 'DT00131', name: 'Cty Minh An' }),
      });
      const merged = partnerSchema.parse(created.data);
      await mergeThroughSuggestion(app, partner, merged);
      const mergedPath = `/partners/${merged.id}`;

      const replies = [
        await patch(mergedPath, { status: EPartnerStatus.Inactive }),
        await app.api.delete(mergedPath, as(caller)),
      ];

      expect(replies.map(({ body }) => refusalSchema.parse(body))).toEqual(
        replies.map(() => ({
          code: EApiErrorCode.PartnerMerged,
          mentions: ['DT00131', 'DT00125'],
        })),
      );
    });
  });

  describe('a bank account', () => {
    let account: IPartnerBankAccount;

    const path = (): string => `/partners/${partner.id}/bank-accounts/${account.id}`;

    const readAccount = async (): Promise<IPartnerBankAccount | undefined> => {
      const reply = await app.api.get(`/partners/${partner.id}/bank-accounts`, as(caller));
      return partnerBankAccountSchema.array().parse(reply.data)[0];
    };

    beforeEach(async () => {
      const [bank] = bankSchema.array().parse((await app.api.get('/banks', as(caller))).data);
      const reply = await app.api.post(`/partners/${partner.id}/bank-accounts`, {
        ...as(caller),
        body: { bankId: bank?.id, accountNo: '0011004567890', accountHolder: 'MINH AN' },
      });
      account = partnerBankAccountSchema.parse(reply.data);
    });

    it('names who saved it first, or the caller in another tab (MSG-CHUNG-02, 03)', async () => {
      expect((await patch(path(), { branch: 'Hà Nội' }, other)).status).toBe(200);
      const stale = { expectedUpdatedAt: account.updatedAt };

      const refused = await patch(path(), { branch: 'Hải Phòng', ...stale });

      expect(refusalOf(refused)).toEqual({
        status: 409,
        code: EApiErrorCode.ChangedSinceRead,
        mentions: ['Trần Thị B', ECompanyRole.Accountant],
      });
      const own = await patch(path(), { branch: 'Hải Phòng', ...stale }, other);
      expect(refusalOf(own)).toEqual({
        status: 409,
        code: EApiErrorCode.ChangedSinceReadByYou,
        mentions: [],
      });
      expect((await readAccount())?.branch).toBe('Hà Nội');
    });

    it('answers the same save sent again as saved, and writes it once', async () => {
      const save = { branch: 'Hà Nội', isDefault: true, expectedUpdatedAt: account.updatedAt };

      const replies = [await patch(path(), save), await patch(path(), save)];

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      const { PartnerBankAccount } = EAuditObjectType;
      expect(await countLines(PartnerBankAccount, EAuditAction.Update, account.id)).toBe(1);
    });

    it('tells "Ngừng dùng" that someone else did it first (MSG-CHUNG-04)', async () => {
      const stop = { isActive: false, expectedUpdatedAt: account.updatedAt };
      expect((await patch(path(), stop, other)).status).toBe(200);

      const second = await patch(path(), stop);
      const again = await patch(path(), stop, other);

      expect([second.status, second.code]).toEqual([409, EApiErrorCode.DoneBySomeoneElse]);
      expect(again.status).toBe(200);
      expect((await readAccount())?.isActive).toBe(false);
    });

    it('names who deleted it; the same person deleting it again finds it done (MSG-CHUNG-10)', async () => {
      expect((await app.api.delete(path(), as(other))).status).toBe(204);

      const replies = [
        await patch(path(), { branch: 'Hà Nội' }),
        await app.api.delete(path(), as(caller)),
      ];

      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => ({
          status: 409,
          code: EApiErrorCode.PartnerBankAccountRemoved,
          mentions: ['Trần Thị B', ECompanyRole.Accountant],
        })),
      );
      expect((await app.api.delete(path(), as(other))).status).toBe(204);
      const { PartnerBankAccount } = EAuditObjectType;
      expect(await countLines(PartnerBankAccount, EAuditAction.Delete, account.id)).toBe(1);
    });
  });

  describe('what a company sets for the partner', () => {
    const put = (body: object, actor = caller): Promise<IReply> =>
      app.api.put(`/partners/${partner.id}/company-settings/${mindra.id}`, {
        ...as(actor),
        body,
      });

    const readSetting = async (): Promise<z.infer<typeof settingRowSchema> | undefined> => {
      const reply = await app.api.get(`/partners/${partner.id}/company-settings`, as(caller));
      return settingRowSchema
        .array()
        .parse(reply.data)
        .find(({ company }) => company.code === 'MD');
    };

    it('names who set it first, with their role at that company (MSG-CHUNG-02, 03)', async () => {
      // One role at the company of the setting, two at the working company.
      await grantRole(app, other.user.id, hoanLong.id, CompanyRole.CASHIER);
      expect((await put({ payableCreditDays: 30, expectedUpdatedAt: null }, other)).status).toBe(
        200,
      );

      const refused = await put({ payableCreditDays: 45, expectedUpdatedAt: null });

      expect(refusalOf(refused)).toEqual({
        status: 409,
        code: EApiErrorCode.ChangedSinceRead,
        mentions: ['Trần Thị B', ECompanyRole.Accountant],
      });
      const own = await put({ payableCreditDays: 60, expectedUpdatedAt: null }, other);
      expect(refusalOf(own).code).toBe(EApiErrorCode.ChangedSinceReadByYou);
      expect((await readSetting())?.saved?.payableCreditDays).toBe(30);
    });

    it('names who emptied it: that deletes the setting', async () => {
      expect((await put({ payableCreditDays: 30 })).status).toBe(200);
      const read = await readSetting();
      expect((await put({}, other)).status).toBe(200);

      const refused = await put({ payableCreditDays: 45, expectedUpdatedAt: read?.updatedAt });

      expect(refusalOf(refused)).toMatchObject({
        code: EApiErrorCode.ChangedSinceRead,
        mentions: ['Trần Thị B', ECompanyRole.Accountant],
      });
      expect(await readSetting()).toMatchObject({ saved: null, updatedAt: null });
    });

    it('answers the same save sent again as saved, and writes it once', async () => {
      const save = { creditLimit: '500000000', expectedUpdatedAt: null };
      const { PartnerCompanySetting } = EAuditObjectType;

      const replies = [await put(save), await put(save)];

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      expect(replies[1]?.data).toEqual(replies[0]?.data);
      expect(await countLines(PartnerCompanySetting, EAuditAction.Create)).toBe(1);
      expect(await countLines(PartnerCompanySetting, EAuditAction.Update)).toBe(0);
      // Emptied twice, it is deleted once.
      const read = await readSetting();
      const emptied = { expectedUpdatedAt: read?.updatedAt };
      expect([(await put(emptied)).status, (await put(emptied)).status]).toEqual([200, 200]);
      expect(await countLines(PartnerCompanySetting, EAuditAction.Delete)).toBe(1);
    });
  });
});
