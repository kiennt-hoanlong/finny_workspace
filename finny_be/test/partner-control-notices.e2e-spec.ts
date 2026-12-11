import { ECompanyRole, FOREIGN_BANK_CODE, IPartner, IWorkingCompany } from '@finny/shared';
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

/** Mails go out after the request answers. */
const waitFor = async (isDone: () => boolean): Promise<void> => {
  for (let round = 0; round < 80 && !isDone(); round += 1) {
    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
  }
  expect(isDone()).toBe(true);
};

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

  it('names an account moved from a foreign bank by the bank name typed in and its last 4 digits (QT-13.3 c, QT-27.1 d)', async () => {
    // Two foreign partners (`partnerBody`); the one merged has an account at "Ngân hàng nước ngoài".
    const kept = await create('NCC0001', 'Mueller GmbH');
    const merged = await create('NCC0002', 'Mueller GmbH Berlin');
    const banks = bankSchema
      .array()
      .parse((await app.api.get('/banks', { token: accountant.accessToken })).data);
    const iban = 'DE89370400440532013000';
    const added = await post(`/partners/${merged.id}/bank-accounts`, {
      bankId: banks.find(({ code }) => code === FOREIGN_BANK_CODE)?.id,
      foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' },
      accountNo: iban,
      accountHolder: 'MUELLER GMBH',
    });
    expect(added.status).toBe(201);
    const suggested = await post('/partner-merge-suggestions', {
      firstPartnerId: merged.id,
      secondPartnerId: kept.id,
    });
    const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(suggested.data);
    app.outbox.length = 0;

    const reply = await post(`/partner-merge-suggestions/${suggestion.id}/confirm`, {
      keepPartnerId: kept.id,
      typedCode: 'NCC0002',
    });

    expect(reply.status).toBe(200);
    const notices = await controlNotices(ENotificationKind.PartnerMergedControl);
    const moved = { movedAccounts: [{ bank: 'Deutsche Bank', lastDigits: '3000' }] };
    expect(notices).toMatchObject([
      { to: ['Giám đốc Mindra'], payload: moved },
      { to: ['Tổng giám đốc Hoàn Long'], payload: moved },
    ]);
    const subject = 'Finny: thông báo kiểm soát, gộp đối tác';
    await waitFor(() => app.outbox.filter((mail) => mail.subject === subject).length === 2);
    const mails = app.outbox.filter((mail) => mail.subject === subject);
    mails.forEach((mail) => {
      expect(mail.text.split('\n').slice(1)).toEqual([
        'Tài khoản ngân hàng chuyển sang:',
        'Deutsche Bank, số cuối 3000',
      ]);
    });
    // QT-32 c: neither the whole number nor the row of the catalogue it was chosen at.
    const sent = JSON.stringify([notices, mails]);
    expect(sent).not.toContain(iban);
    expect(sent).not.toContain('Ngân hàng nước ngoài');
  });

  it('marks a merge of differing tax codes apart, with its link and never the note (QT-13.7 b, c)', async () => {
    const createWithTaxCode = async (code: string, name: string, taxCode: string) => {
      const reply = await post('/partners', partnerBody({ code, name, taxCode }));
      expect(reply.status).toBe(201);
      return partnerSchema.parse(reply.data);
    };
    const kept = await createWithTaxCode('DT00125', 'Cty Sao Mai', '0101234567');
    const merged = await createWithTaxCode('DT00131', 'Cty Sao Mai Hà Nội', '0109999999');
    const suggested = await post('/partner-merge-suggestions', {
      firstPartnerId: merged.id,
      secondPartnerId: kept.id,
    });
    const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(suggested.data);
    app.outbox.length = 0;

    const reply = await post(`/partner-merge-suggestions/${suggestion.id}/confirm`, {
      keepPartnerId: kept.id,
      typedCode: 'DT00131',
      verificationNote: 'Gọi 0901234567, xác nhận cùng một công ty',
    });

    expect(reply.status).toBe(200);
    const link = `https://finny.test/catalogs/partners/merge-suggestions/${suggestion.id}`;
    const notices = await controlNotices(ENotificationKind.PartnerMergedControl);
    expect(notices.map(({ to }) => to)).toEqual([['Giám đốc Mindra'], ['Tổng giám đốc Hoàn Long']]);
    expect(notices.map(({ payload }) => payload)).toMatchObject([
      { identityMismatch: { link } },
      { identityMismatch: { link } },
    ]);
    const subject = 'Finny: thông báo kiểm soát, gộp đối tác [LỆCH DANH TÍNH]';
    await waitFor(() => app.outbox.filter((mail) => mail.subject === subject).length === 2);
    const mails = app.outbox.filter((mail) => mail.subject === subject);
    mails.forEach((mail) => {
      expect(mail.text.split('\n')[0]).toBe(`LỆCH DANH TÍNH. Có nội dung xác minh: ${link}`);
      expect(mail.html).toContain(
        `<p style="color:red;font-weight:bold">LỆCH DANH TÍNH. Có nội dung xác minh: ${link}</p>`,
      );
    });
    // QT-32 c: the note is read in Finny alone, and no number is in a notice.
    const sent = JSON.stringify([notices, mails]);
    ['Gọi 0901234567', '0101234567', '0109999999'].forEach((secret) => {
      expect(sent).not.toContain(secret);
    });
    // The chief accountant role has nobody at Hoàn Long: its CEO is reminded of MISA (FIN-04 QT-44).
    await expect(controlNotices(ENotificationKind.PartnerMergeMisaReminder)).resolves.toEqual([
      {
        to: ['Tổng giám đốc Hoàn Long'],
        payload: {
          companyNames: ['Công ty Hoàn Long'],
          mergedCode: 'DT00131',
          keptCode: 'DT00125',
          link,
        },
      },
    ]);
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
