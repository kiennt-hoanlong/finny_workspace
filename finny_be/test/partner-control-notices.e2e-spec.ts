import { ECompanyRole, IPartner, IWorkingCompany } from '@finny/shared';
import { CompanyRole, UserStatus } from '@prisma/client';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { createCompany, createUser, grantRole, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  createPartnerMergeSuggestionResultSchema,
  partnerCodeChangeSchema,
  partnerSchema,
} from './support/schemas';

describe('FIN-03 QT-32: the control notices to every CEO', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let accountant: ICompanyActor;
  const names = new Map<string, string>();

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const post = (path: string, body: object, actor = accountant): Promise<IReply> =>
    app.api.post(path, { ...as(actor), body });

  const create = async (code: string, name: string): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody({ code, name }));
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const registerNamed = async (
    company: IWorkingCompany,
    role: CompanyRole,
    name: string,
  ): Promise<ICompanyActor> => {
    const actor = await registerAt(app, company, [role], { name });
    names.set(actor.user.id, name);
    return actor;
  };

  /** The control notices of a kind, by recipient name, with what they carry. */
  const controlNotices = async (kind: string) => {
    const rows = await app.prisma.notificationOutbox.findMany({ where: { kind } });
    return rows
      .map(({ recipientUserIds, payload }) => ({
        to: recipientUserIds.map((id) => names.get(id) ?? id),
        payload,
      }))
      .sort((first, second) => String(first.to).localeCompare(String(second.to)));
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    names.clear();
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    const mindra = await createCompany(app, { code: 'MD', name: 'Công ty Mindra' });
    const third = await createCompany(app, { code: 'HT', name: 'Công ty Hồng Thái' });
    accountant = await registerNamed(hoanLong, CompanyRole.ACCOUNTANT, 'Kế toán Hoàn Long');
    await registerNamed(hoanLong, CompanyRole.CEO, 'Tổng giám đốc Hoàn Long');
    // A director of two companies gets one notice; a locked account none.
    const director = await registerNamed(mindra, CompanyRole.CEO, 'Giám đốc Mindra');
    await grantRole(app, director.user.id, third.id, CompanyRole.CEO);
    const locked = await createUser(app, { name: 'Giám đốc cũ', status: UserStatus.LOCKED });
    await grantRole(app, locked.id, third.id, CompanyRole.CEO);
  });

  afterAll(() => app.close());

  it('tells every CEO of a merge, an account moved by its bank and last 4 digits (b, c, d)', async () => {
    const kept = await create('DT00125', 'Cty Sao Mai');
    const merged = await create('DT00131', 'Cty Sao Mai Hà Nội');
    const [bank, otherBank] = bankSchema
      .array()
      .parse((await app.api.get('/banks', { token: accountant.accessToken })).data);
    const addAccount = async (partner: IPartner, bankId: string | undefined, accountNo: string) =>
      expect(
        (
          await post(`/partners/${partner.id}/bank-accounts`, {
            bankId,
            accountNo,
            accountHolder: 'SAO MAI',
          })
        ).status,
      ).toBe(201);
    await addAccount(kept, bank?.id, '0011004567890');
    // The account both have stays as it is; the other moves (QT-13.3 a).
    await addAccount(merged, bank?.id, '0011004567890');
    await addAccount(merged, otherBank?.id, '19033344447890');
    const suggested = await post('/partner-merge-suggestions', {
      firstPartnerId: merged.id,
      secondPartnerId: kept.id,
    });
    const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(suggested.data);

    const reply = await post(`/partner-merge-suggestions/${suggestion.id}/confirm`, {
      keepPartnerId: kept.id,
      typedCode: 'DT00131',
    });

    expect(reply.status).toBe(200);
    const notices = await controlNotices(ENotificationKind.PartnerMergedControl);
    expect(notices.map(({ to }) => to)).toEqual([['Giám đốc Mindra'], ['Tổng giám đốc Hoàn Long']]);
    expect(notices[0]?.payload).toMatchObject({
      actorName: 'Kế toán Hoàn Long',
      merged: { code: 'DT00131', name: 'Cty Sao Mai Hà Nội' },
      kept: { code: 'DT00125', name: 'Cty Sao Mai' },
      movedAccounts: [{ bank: otherBank?.shortName, lastDigits: '7890' }],
    });
    // QT-32 c: never a full account number.
    expect(JSON.stringify(notices)).not.toContain('19033344447890');
  });

  it('tells every CEO of a code change when it takes effect, not before (b)', async () => {
    const chiefAccountant = await registerNamed(
      hoanLong,
      CompanyRole.CHIEF_ACCOUNTANT,
      'Kế toán trưởng',
    );
    const ceo = await registerAt(app, hoanLong, [CompanyRole.CEO], { name: 'Phó TGĐ' });
    names.set(ceo.user.id, 'Phó TGĐ');
    const partner = await create('DT00126', 'Cty Hồng Hà');
    const sent = partnerCodeChangeSchema.parse(
      (await post(`/partners/${partner.id}/code-changes`, { newCode: 'NCC-05', reason: 'Gọn mã' }))
        .data,
    );
    const approve = (role: string, actor: ICompanyActor) =>
      post(`/partner-code-changes/${sent.id}/approve`, { role }, actor);

    expect((await approve(ECompanyRole.ChiefAccountant, chiefAccountant)).status).toBe(200);
    expect(await controlNotices(ENotificationKind.PartnerCodeChangedControl)).toEqual([]);
    expect((await approve(ECompanyRole.Ceo, ceo)).status).toBe(200);

    const notices = await controlNotices(ENotificationKind.PartnerCodeChangedControl);
    expect(notices.map(({ to }) => to)).toEqual([
      ['Giám đốc Mindra'],
      ['Phó TGĐ'],
      ['Tổng giám đốc Hoàn Long'],
    ]);
    expect(notices[0]?.payload).toMatchObject({
      actorName: 'Phó TGĐ',
      oldCode: 'DT00126',
      newCode: 'NCC-05',
      partnerName: 'Cty Hồng Hà',
      companyName: 'Công ty Hoàn Long',
    });
  });
});
