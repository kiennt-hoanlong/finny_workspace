import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerStatus,
  FOREIGN_BANK_CODE,
  IBank,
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
import {
  bankSchema,
  partnerBankAccountSchema,
  partnerCodeChangeSchema,
  partnerSchema,
  savedPartnerBankAccountSchema,
} from './support/schemas';

const settingRowSchema = z.object({
  company: z.object({ code: z.string() }),
  saved: z.object({ payableCreditDays: z.number().nullable() }).nullable(),
  updatedAt: z.iso.datetime().nullable(),
});

const refusalSchema = z.object({ code: z.string(), mentions: z.array(z.string()).default([]) });

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

const { RecordChanged, RecordChangedByYou, RecordRemoved, DoneBySomeoneElse } = EApiErrorCode;

/** Who got there first, with the role that let them. */
const BY_OTHER = ['Trần Thị B', ECompanyRole.Accountant];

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

  const createPartner = async (code: string, name: string, body = {}): Promise<IPartner> => {
    const reply = await app.api.post('/partners', {
      ...as(caller),
      body: partnerBody({ code, name, ...body }),
    });
    return partnerSchema.parse(reply.data);
  };

  const refusalOf = ({ status, body }: IReply) => ({ status, ...refusalSchema.parse(body) });

  /** A refusal naming the record, then who saved or deleted it and when. */
  const refused = (code: EApiErrorCode, ...mentions: string[]) => ({ status: 409, code, mentions });

  const countLines = (
    objectType: EAuditObjectType,
    action: EAuditAction,
    objectId?: string,
  ): Promise<number> => app.prisma.auditLog.count({ where: { objectType, action, objectId } });

  /** The moment of the last such line: the one a refusal names. */
  const lastLoggedAt = async (
    objectType: EAuditObjectType,
    action: EAuditAction,
  ): Promise<string> => {
    const { occurredAt } = await app.prisma.auditLog.findFirstOrThrow({
      where: { objectType, action },
      orderBy: { occurredAt: 'desc' },
      select: { occurredAt: true },
    });
    return occurredAt.toISOString();
  };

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
    partner = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An');
  });

  afterAll(() => app.close());

  describe('a partner', () => {
    const { Partner } = EAuditObjectType;
    const NAMED = [Partner, 'DT00125', ''];

    const path = (): string => `/partners/${partner.id}`;

    it('names who saved it first, their role and when, and saves nothing (MSG-CHUNG-02)', async () => {
      const read = await readPartner();
      expect((await patch(path(), { phone: '0901234567' }, other)).status).toBe(200);

      const reply = await patch(path(), {
        phone: '0987654321',
        expectedUpdatedAt: read.updatedAt,
      });

      const savedAt = await lastLoggedAt(Partner, EAuditAction.Update);
      expect(refusalOf(reply)).toEqual(refused(RecordChanged, ...NAMED, ...BY_OTHER, savedAt));
      expect((await readPartner()).phone).toBe('0901234567');
      // The same content too: the page shows what it was before that save.
      const same = await patch(path(), {
        phone: '0901234567',
        expectedUpdatedAt: read.updatedAt,
      });
      expect(refusalOf(same)).toEqual(refusalOf(reply));
    });

    it('names the one role of two that let them save', async () => {
      const read = await readPartner();
      await grantRole(app, other.user.id, hoanLong.id, CompanyRole.CASHIER);
      expect((await patch(path(), { phone: '0901234567' }, other)).status).toBe(200);

      const reply = await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt });

      const savedAt = await lastLoggedAt(Partner, EAuditAction.Update);
      expect(refusalOf(reply).mentions).toEqual([...NAMED, ...BY_OTHER, savedAt]);
    });

    it('names who removed an alias of it: that saves the partner too', async () => {
      const aliases = `${path()}/aliases`;
      const body = { name: 'Minh An' };
      expect((await app.api.post(aliases, { ...as(caller), body })).status).toBe(200);
      const read = await readPartner();
      const removal = await app.api.post(`${aliases}/remove`, { ...as(other), body });
      expect(removal.status).toBe(200);

      const reply = await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt });

      const removedAt = await lastLoggedAt(EAuditObjectType.PartnerAlias, EAuditAction.Delete);
      expect(refusalOf(reply)).toEqual(refused(RecordChanged, ...NAMED, ...BY_OTHER, removedAt));
      // Another partner's alias, removed since by the caller, is not a save of this one.
      const another = await createPartner('DT00131', 'Tokyo Paper');
      const others = `/partners/${another.id}/aliases`;
      const theirs = { ...as(caller), body: { name: 'Tokyo' } };
      expect((await app.api.post(others, theirs)).status).toBe(200);
      expect((await app.api.post(`${others}/remove`, theirs)).status).toBe(200);
      const later = await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt });
      expect(refusalOf(later)).toEqual(refusalOf(reply));
    });

    it('names who merged another partner into it, though that filled nothing in', async () => {
      const read = await readPartner();
      await mergeThroughSuggestion(app, partner, await createPartner('DT00131', 'Cty Minh An'));

      const reply = await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt });

      const { PartnerMergeSuggestion } = EAuditObjectType;
      const { occurredAt, actor } = await app.prisma.auditLog.findFirstOrThrow({
        where: { objectType: PartnerMergeSuggestion, action: EAuditAction.Approve },
        select: { occurredAt: true, actor: { select: { name: true } } },
      });
      const byMerger = [actor?.name ?? '', ECompanyRole.Accountant, occurredAt.toISOString()];
      expect(refusalOf(reply)).toEqual(refused(RecordChanged, ...NAMED, ...byMerger));
      expect(await countLines(Partner, EAuditAction.Update, partner.id)).toBe(0);
    });

    it('names the CEO whose approval gave it a new code: no cell of theirs does (QT-24)', async () => {
      const ceo = await registerAt(app, hoanLong, [CompanyRole.CEO], { name: 'Lê Văn C' });
      const read = await readPartner();
      const sent = await app.api.post(`${path()}/code-changes`, {
        ...as(caller),
        body: { newCode: 'DT00200', reason: 'Đổi theo mã MISA' },
      });
      const { id } = partnerCodeChangeSchema.parse(sent.data);
      const approval = await app.api.post(`/partner-code-changes/${id}/approve`, {
        ...as(ceo),
        body: { role: ECompanyRole.Ceo },
      });
      expect(approval.status).toBe(200);

      const reply = await patch(path(), { phone: '1', expectedUpdatedAt: read.updatedAt });

      const savedAt = await lastLoggedAt(Partner, EAuditAction.Update);
      const byCeo = ['Lê Văn C', ECompanyRole.Ceo, savedAt];
      expect(refusalOf(reply)).toEqual(refused(RecordChanged, Partner, 'DT00200', '', ...byCeo));
    });

    it('tells the caller they changed it in another tab (MSG-CHUNG-03)', async () => {
      const read = await readPartner();
      expect((await patch(path(), { phone: '0901234567' })).status).toBe(200);

      const reply = await patch(path(), {
        phone: '0987654321',
        expectedUpdatedAt: read.updatedAt,
      });

      const savedAt = await lastLoggedAt(Partner, EAuditAction.Update);
      expect(refusalOf(reply)).toEqual(refused(RecordChangedByYou, ...NAMED, savedAt));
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
      expect(await countLines(Partner, EAuditAction.Update, partner.id)).toBe(1);
      // Another group is another save.
      const without = await patch(path(), { groupIds: [], expectedUpdatedAt: read.updatedAt });
      expect(without.code).toBe(RecordChangedByYou);
    });

    it('writes one save pressed twice at once a single time', async () => {
      for (let round = 1; round <= ROUNDS; round += 1) {
        const { updatedAt } = await readPartner();
        const save = { note: `Lần ${round}`, expectedUpdatedAt: updatedAt };

        const replies = await Promise.all([patch(path(), save), patch(path(), save)]);

        expect(replies.map(({ status }) => status)).toEqual([200, 200]);
        expect(replies[1]?.data).toEqual(replies[0]?.data);
        expect(await countLines(Partner, EAuditAction.Update, partner.id)).toBe(round);
      }
    });

    it('tells "Ngừng dùng" that someone else did it first (MSG-CHUNG-04)', async () => {
      const read = await readPartner();
      const stop = { status: EPartnerStatus.Inactive, expectedUpdatedAt: read.updatedAt };
      expect((await patch(path(), stop, other)).status).toBe(200);

      const second = await patch(path(), stop);
      // Their own press sent again finds it done.
      const again = await patch(path(), stop, other);

      expect(refusalOf(second)).toEqual(refused(DoneBySomeoneElse));
      expect(again.status).toBe(200);
      expect(await countLines(Partner, EAuditAction.Update, partner.id)).toBe(1);
      // Asked with no version, as an old page does: nothing is checked, and nothing is written.
      expect((await patch(path(), { status: EPartnerStatus.Inactive })).status).toBe(200);
      expect(await countLines(Partner, EAuditAction.Update, partner.id)).toBe(1);
    });

    it('tells who stopped it apart from who edited it after', async () => {
      const read = await readPartner();
      const stop = { status: EPartnerStatus.Inactive, expectedUpdatedAt: read.updatedAt };
      expect((await patch(path(), stop, other)).status).toBe(200);
      expect((await patch(path(), { phone: '0901234567' })).status).toBe(200);

      const byWhoEdited = await patch(path(), stop);
      const byWhoStopped = await patch(path(), stop, other);

      expect(refusalOf(byWhoEdited)).toEqual(refused(DoneBySomeoneElse));
      expect(byWhoStopped.status).toBe(200);
      // "Dùng lại" from the page that shows it stopped still finds the edit made since.
      const savedAt = await lastLoggedAt(Partner, EAuditAction.Update);
      const reuse = { status: EPartnerStatus.Active, expectedUpdatedAt: read.updatedAt };
      expect(refusalOf(await patch(path(), reuse, other))).toEqual(
        refused(RecordChanged, ...NAMED, caller.user.name, ECompanyRole.ChiefAccountant, savedAt),
      );
    });

    it('stops it once when two people press "Ngừng dùng" at the same moment', async () => {
      const { Active, Inactive } = EPartnerStatus;
      for (let round = 1; round <= ROUNDS; round += 1) {
        const { updatedAt } = await readPartner();
        const stop = { status: Inactive, expectedUpdatedAt: updatedAt };

        const replies = await Promise.all([patch(path(), stop), patch(path(), stop, other)]);

        expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
        expect(replies.find(({ status }) => status === 409)?.code).toBe(DoneBySomeoneElse);
        expect((await patch(path(), { status: Active })).status).toBe(200);
        expect(await countLines(Partner, EAuditAction.Update, partner.id)).toBe(2 * round);
      }
    });

    it('names who deleted it to whoever still writes to it, or shows its numbers (MSG-CHUNG-10)', async () => {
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
        await app.api.post(`${path()}/reveal`, as(caller)),
      ];

      const removedAt = await lastLoggedAt(Partner, EAuditAction.Delete);
      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => refused(RecordRemoved, ...NAMED, ...BY_OTHER, removedAt)),
      );
      // Reading it still finds nothing.
      expect((await app.api.get(path(), as(caller))).status).toBe(404);
    });

    it('answers a deletion sent again by the same person as done, and logs it once', async () => {
      const first = await app.api.delete(path(), as(caller));
      const again = await app.api.delete(path(), as(caller));

      expect([first.status, again.status]).toEqual([204, 204]);
      expect(await countLines(Partner, EAuditAction.Delete, partner.id)).toBe(1);
      for (let round = 1; round <= ROUNDS; round += 1) {
        const { id } = await createPartner(`DT0020${round}`, `Đối tác thử ${round}`);

        const replies = await Promise.all(
          [1, 2].map(() => app.api.delete(`/partners/${id}`, as(caller))),
        );

        expect(replies.map(({ status }) => status)).toEqual([204, 204]);
        expect(await countLines(Partner, EAuditAction.Delete, id)).toBe(1);
      }
    });

    it('names the partner kept when it was merged meanwhile (MSG-CHUNG-05)', async () => {
      const merged = await createPartner('DT00131', 'Cty Minh An');
      await mergeThroughSuggestion(app, partner, merged);
      const mergedPath = `/partners/${merged.id}`;

      const replies = [
        await patch(mergedPath, { status: EPartnerStatus.Inactive }),
        await app.api.delete(mergedPath, as(caller)),
      ];

      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => refused(EApiErrorCode.PartnerMerged, 'DT00131', 'DT00125')),
      );
    });
  });

  describe('a bank account', () => {
    const { PartnerBankAccount } = EAuditObjectType;
    /** As a row of the page names it. */
    const NAMED = [PartnerBankAccount, 'Vietcombank', '7890'];

    let banks: IBank[];
    let account: IPartnerBankAccount;

    const bankIdOf = (code: string): string | undefined =>
      banks.find((bank) => bank.code === code)?.id;

    const path = (): string => `/partners/${partner.id}/bank-accounts/${account.id}`;

    const readAccount = async (): Promise<IPartnerBankAccount | undefined> => {
      const reply = await app.api.get(`/partners/${partner.id}/bank-accounts`, as(caller));
      return partnerBankAccountSchema.array().parse(reply.data)[0];
    };

    const addAccount = async (body: object): Promise<IPartnerBankAccount> => {
      const reply = await app.api.post(`/partners/${partner.id}/bank-accounts`, {
        ...as(caller),
        body: { accountHolder: 'MINH AN', ...body },
      });
      return savedPartnerBankAccountSchema.parse(reply.data);
    };

    beforeEach(async () => {
      banks = bankSchema.array().parse((await app.api.get('/banks', as(caller))).data);
      account = await addAccount({ bankId: bankIdOf('VCB'), accountNo: '0011004567890' });
    });

    it('names who saved it first, or the caller in another tab (MSG-CHUNG-02, 03)', async () => {
      expect((await patch(path(), { branch: 'Hà Nội' }, other)).status).toBe(200);
      const stale = { expectedUpdatedAt: account.updatedAt };

      const replies = [
        await patch(path(), { branch: 'Hải Phòng', ...stale }),
        await patch(path(), { branch: 'Hà Nội', ...stale }),
      ];

      const savedAt = await lastLoggedAt(PartnerBankAccount, EAuditAction.Update);
      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => refused(RecordChanged, ...NAMED, ...BY_OTHER, savedAt)),
      );
      const own = await patch(path(), { branch: 'Hải Phòng', ...stale }, other);
      expect(refusalOf(own)).toEqual(refused(RecordChangedByYou, ...NAMED, savedAt));
      expect((await readAccount())?.branch).toBe('Hà Nội');
    });

    it('answers the same save sent again as saved, and writes it once', async () => {
      const save = { branch: 'Hà Nội', isDefault: true, expectedUpdatedAt: account.updatedAt };

      const replies = [await patch(path(), save), await patch(path(), save)];

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      expect(replies[1]?.data).toEqual(replies[0]?.data);
      expect(await countLines(PartnerBankAccount, EAuditAction.Update, account.id)).toBe(1);
    });

    it('tells "Ngừng dùng" that someone else did it first (MSG-CHUNG-04)', async () => {
      const stop = { isActive: false, expectedUpdatedAt: account.updatedAt };
      expect((await patch(path(), stop, other)).status).toBe(200);

      const second = await patch(path(), stop);
      const again = await patch(path(), stop, other);

      expect(refusalOf(second)).toEqual(refused(DoneBySomeoneElse));
      expect(again.status).toBe(200);
      expect((await readAccount())?.isActive).toBe(false);
    });

    it('tells "Đặt làm mặc định" that someone else did it first (MSG-CHUNG-04)', async () => {
      const second = await addAccount({ bankId: bankIdOf('TCB'), accountNo: '19034567894999' });
      const secondPath = `/partners/${partner.id}/bank-accounts/${second.id}`;
      const makeDefault = { isDefault: true, expectedUpdatedAt: second.updatedAt };
      expect((await patch(secondPath, makeDefault, other)).status).toBe(200);

      const late = await patch(secondPath, makeDefault);
      const again = await patch(secondPath, makeDefault, other);

      expect(refusalOf(late)).toEqual(refused(DoneBySomeoneElse));
      expect(again.status).toBe(200);
      // The first account lost the flag by that press: its page is told who made it.
      const savedAt = await lastLoggedAt(PartnerBankAccount, EAuditAction.Update);
      const edit = await patch(path(), {
        branch: 'Hà Nội',
        expectedUpdatedAt: account.updatedAt,
      });
      const { status, code, mentions } = refusalOf(edit);
      expect([status, code, ...mentions.slice(0, -1)]).toEqual([
        409,
        RecordChanged,
        ...NAMED,
        ...BY_OTHER,
      ]);
      expect(Date.parse(mentions.at(-1) ?? '')).toBeLessThanOrEqual(Date.parse(savedAt));
    });

    it('names who deleted it; the same person deleting it again finds it done (MSG-CHUNG-10)', async () => {
      expect((await app.api.delete(path(), as(other))).status).toBe(204);

      const replies = [
        await patch(path(), { branch: 'Hà Nội' }),
        await app.api.delete(path(), as(caller)),
      ];

      const removedAt = await lastLoggedAt(PartnerBankAccount, EAuditAction.Delete);
      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => refused(RecordRemoved, ...NAMED, ...BY_OTHER, removedAt)),
      );
      expect((await app.api.delete(path(), as(other))).status).toBe(204);
      expect(await countLines(PartnerBankAccount, EAuditAction.Delete, account.id)).toBe(1);
    });

    it('names a deleted account at a foreign bank by the bank typed', async () => {
      partner = await createPartner('DT00201', 'Tokyo Paper', { isForeign: true });
      account = await addAccount({
        bankId: bankIdOf(FOREIGN_BANK_CODE),
        foreignBank: { name: 'Bank of Tokyo', swiftCode: 'BOTKJPJT' },
        accountNo: '1234567',
      });
      expect((await app.api.delete(path(), as(other))).status).toBe(204);

      const reply = await app.api.delete(path(), as(caller));

      const removedAt = await lastLoggedAt(PartnerBankAccount, EAuditAction.Delete);
      const named = [PartnerBankAccount, 'Bank of Tokyo', '4567'];
      expect(refusalOf(reply)).toEqual(refused(RecordRemoved, ...named, ...BY_OTHER, removedAt));
    });
  });

  describe('what a company sets for the partner', () => {
    const { PartnerCompanySetting } = EAuditObjectType;
    const NAMED = [PartnerCompanySetting, 'DT00125', 'Công ty Mindra'];

    const put = (body: object, actor = caller, { id } = partner): Promise<IReply> =>
      app.api.put(`/partners/${id}/company-settings/${mindra.id}`, { ...as(actor), body });

    const readSetting = async (): Promise<z.infer<typeof settingRowSchema> | undefined> => {
      const reply = await app.api.get(`/partners/${partner.id}/company-settings`, as(caller));
      return settingRowSchema
        .array()
        .parse(reply.data)
        .find(({ company }) => company.code === 'MD');
    };

    it('names who set it first, with their role at that company (MSG-CHUNG-02, 03)', async () => {
      // An accountant at the company of the setting, a chief accountant at the working company.
      await grantRole(app, other.user.id, hoanLong.id, CompanyRole.CHIEF_ACCOUNTANT);
      expect((await put({ payableCreditDays: 30, expectedUpdatedAt: null }, other)).status).toBe(
        200,
      );

      const replies = [
        await put({ payableCreditDays: 45, expectedUpdatedAt: null }),
        await put({ payableCreditDays: 30, expectedUpdatedAt: null }),
      ];

      const savedAt = await lastLoggedAt(PartnerCompanySetting, EAuditAction.Create);
      expect(replies.map(refusalOf)).toEqual(
        replies.map(() => refused(RecordChanged, ...NAMED, ...BY_OTHER, savedAt)),
      );
      const own = await put({ payableCreditDays: 60, expectedUpdatedAt: null }, other);
      expect(refusalOf(own)).toEqual(refused(RecordChangedByYou, ...NAMED, savedAt));
      expect((await readSetting())?.saved?.payableCreditDays).toBe(30);
    });

    it('names who emptied it: that deletes the setting', async () => {
      expect((await put({ payableCreditDays: 30 })).status).toBe(200);
      const read = await readSetting();
      expect((await put({}, other)).status).toBe(200);
      const emptiedAt = await lastLoggedAt(PartnerCompanySetting, EAuditAction.Delete);
      // Another partner's, emptied since by someone else, is not the one asked about.
      const another = await createPartner('DT00131', 'Cty Minh An');
      expect((await put({ payableCreditDays: 30 }, caller, another)).status).toBe(200);
      expect((await put({}, caller, another)).status).toBe(200);

      const reply = await put({ payableCreditDays: 45, expectedUpdatedAt: read?.updatedAt });

      expect(refusalOf(reply)).toEqual(refused(RecordChanged, ...NAMED, ...BY_OTHER, emptiedAt));
      expect(await readSetting()).toMatchObject({ saved: null, updatedAt: null });
    });

    it('answers the same save sent again as saved, and writes it once', async () => {
      // "0001000" is kept as 1000: the same limit.
      const save = { creditLimit: '0001000', expectedUpdatedAt: null };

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

    it('writes one save pressed twice at once a single time', async () => {
      for (let round = 1; round <= ROUNDS; round += 1) {
        const read = await readSetting();
        const save = { payableCreditDays: round, expectedUpdatedAt: read?.updatedAt };

        const replies = await Promise.all([put(save), put(save)]);

        expect(replies.map(({ status }) => status)).toEqual([200, 200]);
        expect(await countLines(PartnerCompanySetting, EAuditAction.Create)).toBe(1);
        expect(await countLines(PartnerCompanySetting, EAuditAction.Update)).toBe(round - 1);
      }
    });
  });
});
