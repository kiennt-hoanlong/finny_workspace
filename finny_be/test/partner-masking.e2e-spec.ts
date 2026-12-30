import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EPartnerKind,
  EPartnerSearchMatchField,
  IPartner,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  createPartnerMergeSuggestionResultSchema,
  partnerBankAccountSchema,
  partnerListItemSchema,
  partnerMergeSuggestionSchema,
  partnerSchema,
  savedPartnerBankAccountSchema,
} from './support/schemas';

const revealedSchema = z.strictObject({
  identityNo: z.string().nullable(),
  otherIdentityNos: z.array(z.string()),
  taxCode: z.string().nullable(),
  bankAccounts: z.array(z.strictObject({ id: z.uuid(), accountNo: z.string() })),
});

describe('FIN-03 QT-34: the numbers of a person shown masked, and "Hiện"', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let accountant: ICompanyActor;
  let person: IPartner;
  let organization: IPartner;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const post = (path: string, body: object, actor = accountant): Promise<IReply> =>
    app.api.post(path, { ...as(actor), body });

  const addAccount = async (partner: IPartner, accountNo: string): Promise<string> => {
    const [bank] = bankSchema
      .array()
      .parse((await app.api.get('/banks', { token: accountant.accessToken })).data);
    const reply = await post(`/partners/${partner.id}/bank-accounts`, {
      bankId: bank?.id,
      accountNo,
      accountHolder: 'NGUYEN VAN AN',
    });
    expect(reply.status).toBe(201);
    return savedPartnerBankAccountSchema.parse(reply.data).accountNo;
  };

  const accountsOf = async (partner: IPartner): Promise<string[]> =>
    partnerBankAccountSchema
      .array()
      .parse((await app.api.get(`/partners/${partner.id}/bank-accounts`, as(accountant))).data)
      .map(({ accountNo }) => accountNo);

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
    const created = await post(
      '/partners',
      partnerBody({
        code: 'NCC-05',
        name: 'Nguyễn Văn An',
        kind: EPartnerKind.Individual,
        identityNo: '001090012345',
        taxCode: '8001234567',
      }),
    );
    expect(created.status).toBe(201);
    person = partnerSchema.parse(created.data);
    organization = partnerSchema.parse(
      (await post('/partners', partnerBody({ code: 'NCC-06', name: 'Cty Sao Mai' }))).data,
    );
  });

  afterAll(() => app.close());

  it('masks the ID number, tax code and accounts of a person everywhere (a, d)', async () => {
    expect([person.identityNo, person.taxCode]).toEqual(['********2345', '******4567']);
    const detail = partnerSchema.parse(
      (await app.api.get(`/partners/${person.id}`, as(accountant))).data,
    );
    const listed = partnerListItemSchema
      .array()
      .parse((await app.api.get('/partners?limit=50', as(accountant))).data)
      .find(({ id }) => id === person.id);
    expect([detail.identityNo, detail.taxCode, listed?.identityNo]).toEqual([
      '********2345',
      '******4567',
      '********2345',
    ]);

    expect(await addAccount(person, '0011004567890')).toBe('*********7890');
    expect(await accountsOf(person)).toEqual(['*********7890']);
    // As FIN-01 QT-21a a: nothing of a number of four characters or fewer is left.
    expect(await addAccount(person, '6868')).toBe('****');
    // An organization's account is shown in full, to compare when paying.
    expect(await addAccount(organization, '19033344447890')).toBe('19033344447890');

    // The duplicate dialog masks the partner it suggests; the comparison uses the full number.
    const hints = await post('/partners/duplicate-suggestions', {
      name: 'Nguyễn Văn Bình',
      kind: EPartnerKind.Individual,
      taxCode: '8001234567',
    });
    expect(hints.status).toBe(200);
    expect(JSON.stringify(hints.data)).toContain('******4567');
    expect(JSON.stringify(hints.data)).not.toContain('8001234567');
  });

  it('masks the numbers of a person on the page that compares a pair to merge (a, d)', async () => {
    await addAccount(person, '0011004567890');
    const created = await post(
      '/partners',
      partnerBody({
        code: 'NCC-07',
        name: 'Nguyễn Văn An',
        kind: EPartnerKind.Individual,
        identityNo: '001090099999',
        taxCode: '8009999999',
      }),
    );
    expect(created.status).toBe(201);
    const twin = partnerSchema.parse(created.data);
    const suggested = await post('/partner-merge-suggestions', {
      firstPartnerId: person.id,
      secondPartnerId: twin.id,
    });
    expect(suggested.status).toBe(201);
    const { suggestion } = createPartnerMergeSuggestionResultSchema.parse(suggested.data);

    const reply = await app.api.get(`/partner-merge-suggestions/${suggestion.id}`, as(accountant));
    const page = partnerMergeSuggestionSchema.parse(reply.data);
    const sideOf = ({ id }: IPartner) =>
      [page.first, page.second].find(({ partner }) => partner.id === id);

    expect([sideOf(person)?.partner.identityNo, sideOf(person)?.partner.taxCode]).toEqual([
      '********2345',
      '******4567',
    ]);
    expect(sideOf(person)?.bankAccounts.map(({ accountNo }) => accountNo)).toEqual([
      '*********7890',
    ]);
    expect(sideOf(twin)?.partner.identityNo).toBe('********9999');
    for (const full of ['001090012345', '8001234567', '0011004567890', '001090099999']) {
      expect(JSON.stringify(reply.data)).not.toContain(full);
    }
  });

  it('keeps the ID numbers of a person masked once the partner is an organization (a)', async () => {
    // As a merge leaves it, with the number of the other partner (QT-13.3 f).
    await app.prisma.partner.update({
      where: { id: person.id },
      data: { otherIdentityNos: ['079090054321'] },
    });

    const edited = await app.api.patch(`/partners/${person.id}`, {
      ...as(accountant),
      body: { kind: EPartnerKind.Organization, taxCode: '0101234567' },
    });

    expect(edited.status).toBe(200);
    expect(partnerSchema.parse(edited.data)).toMatchObject({
      taxCode: '0101234567',
      identityNo: null,
      otherIdentityNos: ['********4321'],
    });
    const found = await app.api.get('/partners?q=079090054321', as(accountant));
    expect(partnerListItemSchema.array().parse(found.data)).toMatchObject([
      {
        id: person.id,
        otherIdentityNos: ['********4321'],
        searchMatches: [{ field: EPartnerSearchMatchField.IdentityNo, value: '********4321' }],
      },
    ]);
  });

  it("refuses a masked number sent back as a tax code, a foreign person's too (a)", async () => {
    const madeForeign = await app.api.patch(`/partners/${person.id}`, {
      ...as(accountant),
      body: { isForeign: true },
    });
    expect(madeForeign.status).toBe(200);

    const sentBack = await app.api.patch(`/partners/${person.id}`, {
      ...as(accountant),
      body: { name: 'Nguyễn Văn An', taxCode: person.taxCode },
    });

    expect(person.taxCode).toBe('******4567');
    expect([sentBack.status, sentBack.code]).toEqual([400, EApiErrorCode.PartnerTaxCodeInvalid]);
    const saved = await app.prisma.partner.findUniqueOrThrow({ where: { id: person.id } });
    expect(saved.taxCode).toBe('8001234567');
  });

  it('shows the numbers in full to the Update cell, never to an administrator, and logs it (b)', async () => {
    await addAccount(person, '0011004567890');
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const administrator = await registerAt(app, hoanLong, [
      CompanyRole.ACCOUNTANT,
      CompanyRole.COMPANY_ADMIN,
    ]);
    const reveal = (actor: ICompanyActor): Promise<IReply> =>
      post(`/partners/${person.id}/reveal`, {}, actor);

    const reply = await reveal(accountant);

    expect(reply.status).toBe(200);
    expect(revealedSchema.parse(reply.data)).toMatchObject({
      identityNo: '001090012345',
      taxCode: '8001234567',
      bankAccounts: [{ accountNo: '0011004567890' }],
    });
    expect([(await reveal(manager)).code, (await reveal(administrator)).code]).toEqual([
      EApiErrorCode.PermissionDenied,
      EApiErrorCode.PermissionDenied,
    ]);
    const lines = await app.prisma.auditLog.findMany({
      where: { action: EAuditAction.Reveal, objectType: EAuditObjectType.Partner },
    });
    expect(lines).toMatchObject([{ actorId: accountant.user.id, objectId: person.id }]);
    expect(JSON.stringify(lines)).not.toContain('001090012345');
  });
});
