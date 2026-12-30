import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerCodeChangeStatus,
  EPartnerDuplicateSignal,
  EPartnerKind,
  EPartnerMergeSuggestionStatus,
  EPartnerSource,
  EPartnerStatus,
  EPermissionAction,
  IPartner,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { PartnerCodeChangeNoticesService } from '../src/modules/partners/partner-code-change-notices.service';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { addWalkInPartner, allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  createPartnerMergeSuggestionResultSchema,
  partnerCodeChangeSchema,
  partnerDuplicateSuggestionSchema,
  partnerGroupSchema,
  partnerListItemSchema,
  partnerSchema,
} from './support/schemas';

describe('FIN-03 UC 4.8: deleting a partner, and removing an alias', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  let accountant: ICompanyActor;

  const as = ({ accessToken, companyId }: ICompanyActor) => ({ token: accessToken, companyId });

  const post = (path: string, body: object, actor = accountant): Promise<IReply> =>
    app.api.post(path, { ...as(actor), body });

  const create = async (body: Record<string, unknown>): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody(body));
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const remove = (partner: IPartner, actor = accountant): Promise<IReply> =>
    app.api.delete(`/partners/${partner.id}`, as(actor));

  /** A merge suggestion of the pair, waiting for an accountant (UC 4.9). */
  const suggestPair = async (first: IPartner, second: IPartner): Promise<string> => {
    const reply = await post('/partner-merge-suggestions', {
      firstPartnerId: first.id,
      secondPartnerId: second.id,
    });
    return createPartnerMergeSuggestionResultSchema.parse(reply.data).suggestion.id;
  };

  /** A remembered pair: its suggestion rejected with a reason (QT-23 d). */
  const rememberPair = async (first: IPartner, second: IPartner): Promise<void> => {
    const id = await suggestPair(first, second);
    const reply = await post(`/partner-merge-suggestions/${id}/reject`, {
      reason: 'Hai bên khác nhau',
    });
    expect(reply.status).toBe(200);
  };

  const addAccount = async (partner: IPartner, accountNo: string): Promise<string | undefined> => {
    const [bank] = bankSchema.array().parse((await app.api.get('/banks', as(accountant))).data);
    const reply = await post(`/partners/${partner.id}/bank-accounts`, {
      bankId: bank?.id,
      accountNo,
      accountHolder: partner.name,
    });
    expect(reply.status).toBe(201);
    return bank?.id;
  };

  const saveSetting = async (partner: IPartner, body: object): Promise<void> => {
    const reply = await app.api.put(`/partners/${partner.id}/company-settings/${hoanLong.id}`, {
      ...as(accountant),
      body,
    });
    expect(reply.status).toBe(200);
  };

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    // A requester who may edit partners, not delete them.
    await allowPartnerDirectory(app, { [ECompanyRole.Requester]: [EPermissionAction.Update] });
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await registerAt(app, hoanLong, [CompanyRole.ACCOUNTANT]);
  });

  afterAll(() => app.close());

  it('deletes the partner with what goes with it, and keeps its code taken (steps 3, 4)', async () => {
    await registerAt(app, hoanLong, [CompanyRole.CHIEF_ACCOUNTANT]);
    const group = partnerGroupSchema.parse(
      (await post('/partner-groups', { code: 'VPP', name: 'Văn phòng phẩm' })).data,
    );
    const minhAn = await create({
      code: 'DT00019',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      phone: '0901234567',
      email: 'an@example.com',
      address: 'Hà Nội',
      groupIds: [group.id],
    });
    const waiting = await create({ code: 'KH-01', name: 'Cty Sao Mai' });
    const remembered = await create({ code: 'KH-02', name: 'Cty Hồng Hà' });
    expect((await post(`/partners/${minhAn.id}/aliases`, { name: 'Anh An' })).status).toBe(200);
    const [bank] = bankSchema
      .array()
      .parse((await app.api.get('/banks', { token: accountant.accessToken })).data);
    const account = await post(`/partners/${minhAn.id}/bank-accounts`, {
      bankId: bank?.id,
      accountNo: '0011004567890',
      accountHolder: 'NGUYEN VAN AN',
    });
    expect(account.status).toBe(201);
    const setting = await app.api.put(`/partners/${minhAn.id}/company-settings/${hoanLong.id}`, {
      ...as(accountant),
      body: { creditLimit: '500000000' },
    });
    expect(setting.status).toBe(200);
    const suggest = async (other: IPartner): Promise<string> => {
      const reply = await post('/partner-merge-suggestions', {
        firstPartnerId: minhAn.id,
        secondPartnerId: other.id,
      });
      return createPartnerMergeSuggestionResultSchema.parse(reply.data).suggestion.id;
    };
    await suggest(waiting);
    const rejected = await suggest(remembered);
    expect(
      (await post(`/partner-merge-suggestions/${rejected}/reject`, { reason: 'Hai bên khác nhau' }))
        .status,
    ).toBe(200);
    const sent = partnerCodeChangeSchema.parse(
      (
        await post(`/partners/${minhAn.id}/code-changes`, {
          newCode: 'KH-AN',
          reason: 'Chuẩn hoá mã',
        })
      ).data,
    );
    await app.prisma.notificationOutbox.deleteMany();

    const reply = await remove(minhAn);

    expect(reply.status).toBe(204);
    expect((await app.api.get(`/partners/${minhAn.id}`, as(accountant))).status).toBe(404);
    const listed = await app.api.get('/partners?limit=50', as(accountant));
    expect(
      partnerListItemSchema
        .array()
        .parse(listed.data)
        .map(({ code }) => code),
    ).toEqual(['KH-01', 'KH-02']);
    const { prisma } = app;
    const where = { partnerId: minhAn.id };
    expect(
      await Promise.all([
        prisma.partnerBankAccount.count({ where }),
        prisma.partnerCompanySetting.count({ where }),
        prisma.partnerAlias.count({ where }),
        prisma.partnerGroupMember.count({ where }),
        prisma.partnerMergeSuggestion.count(),
      ]),
    ).toEqual([0, 0, 0, 0, 0]);
    // The row holds the code, without the contact details.
    const row = await prisma.partner.findUniqueOrThrow({ where: { id: minhAn.id } });
    expect(row).toMatchObject({
      code: 'DT00019',
      identityNo: null,
      phone: null,
      email: null,
      address: null,
    });
    expect(row.deletedAt).toBeInstanceOf(Date);
    // QT-12 c: the request waiting is rejected, nobody rejecting it, and its submitter told.
    const closed = partnerCodeChangeSchema.parse(
      (await app.api.get(`/partner-code-changes/${sent.id}`, as(accountant))).data,
    );
    expect(closed).toMatchObject({
      status: EPartnerCodeChangeStatus.Rejected,
      isPartnerDeleted: true,
      partner: { id: minhAn.id, code: 'DT00019' },
    });
    expect(await prisma.notificationOutbox.findMany()).toMatchObject([
      {
        kind: ENotificationKind.PartnerCodeChangeRejected,
        recipientUserIds: [accountant.user.id],
        payload: { oldCode: 'DT00019', newCode: 'KH-AN', reason: 'Đối tác đã bị xóa' },
      },
    ]);
    const [line] = await prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.Partner, action: EAuditAction.Delete },
    });
    expect(line).toMatchObject({
      action: EAuditAction.Delete,
      actorId: accountant.user.id,
      objectId: minhAn.id,
      before: { code: 'DT00019', aliases: ['Anh An'], groupIds: [group.id] },
      after: null,
    });
    // QT-12 d: the code is never given again, typed or by the numbering.
    expect((await post('/partners', partnerBody({ code: 'DT00019', name: 'Cty Mới' }))).code).toBe(
      EApiErrorCode.PartnerCodeTaken,
    );
    expect((await create({ name: 'Cty Mới' })).code).toBe('DT00020');
  });

  it('logs in the deletion line the accounts and the settings deleted with the partner (QT-18, step 3)', async () => {
    const saoMai = await create({ code: 'KH-01', name: 'Cty Sao Mai', taxCode: '0101234567' });
    const bankId = await addAccount(saoMai, '0011004567890');
    await saveSetting(saoMai, {
      receivableAccountCode: '1311',
      creditLimit: '500000000',
      receivableCreditDays: 45,
    });

    expect((await remove(saoMai)).status).toBe(204);

    const lines = await app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.Partner, action: EAuditAction.Delete },
    });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      actorId: accountant.user.id,
      objectId: saoMai.id,
      before: {
        code: 'KH-01',
        taxCode: '0101234567',
        bankAccounts: [{ bankId, isDefault: true }],
        companySettings: [
          {
            partnerId: saoMai.id,
            companyId: hoanLong.id,
            receivableAccountCode: '1311',
            payableAccountCode: null,
            creditLimit: '500000000',
            receivableCreditDays: 45,
            payableCreditDays: null,
          },
        ],
      },
      after: null,
    });
    // An account number is kept encrypted in the log (FIN-21 QT-34).
    expect(JSON.stringify(lines)).not.toContain('0011004567890');
  });

  it('keeps "Khách lẻ", though nothing names it: it is only stopped (3d, QT-37 b)', async () => {
    const { id } = await addWalkInPartner(app);
    const walkIn = partnerSchema.parse((await app.api.get(`/partners/${id}`, as(accountant))).data);
    expect(walkIn).toMatchObject({ code: 'KHACH-LE', source: EPartnerSource.Seeded });

    const refused = await remove(walkIn);

    expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.PartnerIsWalkIn]);
    const stopped = await app.api.patch(`/partners/${id}`, {
      ...as(accountant),
      body: { status: EPartnerStatus.Inactive },
    });
    expect(stopped.status).toBe(200);
    expect((await remove(walkIn)).code).toBe(EApiErrorCode.PartnerIsWalkIn);
  });

  it('keeps the partners of a confirmed merge, kept or merged (3b)', async () => {
    const kept = await create({ code: 'KH-01', name: 'Cty Sao Mai' });
    const merged = await create({ code: 'KH-02', name: 'Cty Sao Mai Hà Nội' });
    await mergeThroughSuggestion(app, kept, merged);

    expect((await remove(kept)).code).toBe(EApiErrorCode.PartnerInConfirmedMerge);
    expect((await remove(merged)).code).toBe(EApiErrorCode.PartnerMerged);
    expect(await app.prisma.partner.count({ where: { deletedAt: { not: null } } })).toBe(0);
  });

  it('refuses to stop or use again a merged partner, which stays merged (UC 4.8 điều kiện trước)', async () => {
    const kept = await create({ code: 'KH-01', name: 'Cty Sao Mai' });
    const merged = await create({ code: 'KH-02', name: 'Cty Sao Mai Hà Nội' });
    await mergeThroughSuggestion(app, kept, merged);
    const changeStatus = (status: EPartnerStatus): Promise<IReply> =>
      app.api.patch(`/partners/${merged.id}`, { ...as(accountant), body: { status } });

    const replies = [
      await changeStatus(EPartnerStatus.Inactive),
      await changeStatus(EPartnerStatus.Active),
    ];

    expect(replies.map(({ status, code }) => [status, code])).toEqual([
      [409, EApiErrorCode.PartnerMerged],
      [409, EApiErrorCode.PartnerMerged],
    ]);
    const read = await app.api.get(`/partners/${merged.id}`, as(accountant));
    expect(partnerSchema.parse(read.data)).toMatchObject({
      status: EPartnerStatus.Merged,
      mergedInto: { id: kept.id, code: 'KH-01' },
    });
  });

  it('needs the Delete cell (QT-19)', async () => {
    const partner = await create({ code: 'KH-01', name: 'Cty Sao Mai' });
    const requester = await registerAt(app, hoanLong, [CompanyRole.REQUESTER]);
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);

    const replies = await Promise.all([remove(partner, requester), remove(partner, manager)]);

    expect(replies.map(({ status, code }) => [status, code])).toEqual([
      [403, EApiErrorCode.PermissionDenied],
      [403, EApiErrorCode.PermissionDenied],
    ]);
    expect((await remove(partner)).status).toBe(204);
  });

  it('undoes the whole deletion when it fails half-way, and deletes on the next try (4a)', async () => {
    const group = partnerGroupSchema.parse(
      (await post('/partner-groups', { code: 'VPP', name: 'Văn phòng phẩm' })).data,
    );
    const minhAn = await create({
      code: 'DT00019',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      phone: '0901234567',
      groupIds: [group.id],
    });
    expect((await post(`/partners/${minhAn.id}/aliases`, { name: 'Anh An' })).status).toBe(200);
    await addAccount(minhAn, '0011004567890');
    await saveSetting(minhAn, { creditLimit: '500000000' });
    await suggestPair(minhAn, await create({ code: 'KH-01', name: 'Cty Sao Mai' }));
    await rememberPair(minhAn, await create({ code: 'KH-02', name: 'Cty Hồng Hà' }));
    const sent = await post(`/partners/${minhAn.id}/code-changes`, {
      newCode: 'KH-AN',
      reason: 'Chuẩn hoá mã',
    });
    expect(sent.status).toBe(201);
    const { prisma } = app;
    const where = { partnerId: minhAn.id };
    const state = async () => ({
      partner: await prisma.partner.findUniqueOrThrow({ where: { id: minhAn.id } }),
      withIt: await Promise.all([
        prisma.partnerBankAccount.count({ where }),
        prisma.partnerCompanySetting.count({ where }),
        prisma.partnerAlias.count({ where }),
        prisma.partnerGroupMember.count({ where }),
      ]),
      suggestions: await prisma.partnerMergeSuggestion.findMany({
        select: { firstPartnerId: true, secondPartnerId: true, status: true, decidedById: true },
        orderBy: { createdAt: 'asc' },
      }),
      codeChanges: await prisma.partnerCodeChange.findMany({ where, select: { status: true } }),
      auditLines: await prisma.auditLog.count(),
      notices: await prisma.notificationOutbox.count(),
    });
    const before = await state();
    // The last step of the deletion's transaction, once every row of it is written.
    const failure = jest
      .spyOn(app.get(PartnerCodeChangeNoticesService), 'recordRejected')
      .mockRejectedValueOnce(new Error('The connection to the database was lost'));

    const reply = await remove(minhAn).finally(() => failure.mockRestore());

    expect([reply.status, reply.code]).toEqual([500, EApiErrorCode.Internal]);
    expect(await state()).toEqual(before);
    expect(before).toMatchObject({
      partner: { deletedAt: null, identityNo: '001090012345', phone: '0901234567' },
      withIt: [1, 1, 1, 1],
      suggestions: [
        { firstPartnerId: minhAn.id, status: EPartnerMergeSuggestionStatus.Pending },
        { firstPartnerId: minhAn.id, status: EPartnerMergeSuggestionStatus.Rejected },
      ],
      codeChanges: [{ status: EPartnerCodeChangeStatus.Pending }],
    });
    // Nothing was left half done: the next try deletes the partner.
    expect((await remove(minhAn)).status).toBe(204);
  });

  it('hints a partner like a deleted one as the first time, without the deleted one (step 4, QT-21)', async () => {
    const minhAn = await create({
      code: 'DT00019',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      phone: '0901234567',
    });
    expect((await post(`/partners/${minhAn.id}/aliases`, { name: 'Anh An' })).status).toBe(200);
    // The other partners of its pairs: one waiting, one remembered.
    const namesake = await create({
      code: 'KH-01',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
    });
    const caller = await create({ code: 'KH-02', name: 'Cty Hồng Hà', phone: '090 123 4567' });
    await suggestPair(minhAn, namesake);
    await rememberPair(minhAn, caller);
    // An organization deleted, matched by its tax code.
    const saoMai = await create({ code: 'KH-03', name: 'Cty Sao Mai', taxCode: '0101234567' });
    const hinted = async (body: object) => {
      const reply = await post('/partners/duplicate-suggestions', body);
      expect(reply.status).toBe(200);
      return partnerDuplicateSuggestionSchema
        .array()
        .parse(reply.data)
        .map(({ partner, signals }) => [partner.code, signals]);
    };
    const likeMinhAn = {
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      identityNo: '001090012345',
      phone: '0901234567',
    };
    const likeSaoMai = { name: 'Cty Sao Mai', taxCode: '0101234567' };
    const { TaxCode, IdentityNo, SameName, Phone } = EPartnerDuplicateSignal;
    expect(await hinted(likeMinhAn)).toEqual([
      ['DT00019', [IdentityNo, SameName, Phone]],
      ['KH-01', [SameName]],
      ['KH-02', [Phone]],
    ]);
    expect(await hinted({ name: 'Anh An' })).toEqual([['DT00019', [SameName]]]);
    expect(await hinted(likeSaoMai)).toEqual([['KH-03', [TaxCode, SameName]]]);

    expect((await remove(minhAn)).status).toBe(204);
    expect((await remove(saoMai)).status).toBe(204);

    expect(await hinted(likeMinhAn)).toEqual([
      ['KH-01', [SameName]],
      ['KH-02', [Phone]],
    ]);
    expect(await hinted({ name: 'Anh An' })).toEqual([]);
    // An organization's tax code stays on the deleted row: it is not hinted all the same.
    expect(await hinted(likeSaoMai)).toEqual([]);
    expect((await create(likeMinhAn)).code).toBe('DT00020');
  });

  it('removes an alias by its name, with the Update cell, and logs it (QT-18)', async () => {
    const partner = await create({ code: 'KH-01', name: 'Cty Sao Mai' });
    await post(`/partners/${partner.id}/aliases`, { name: 'Sao Mai Group' });
    const requester = await registerAt(app, hoanLong, [CompanyRole.REQUESTER]);
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const path = `/partners/${partner.id}/aliases/remove`;
    const sent = { name: '  sao mai   GROUP ' };

    expect((await post(path, { name: 'Sao Mai Group' }, manager)).status).toBe(403);
    const reply = await post(path, sent, requester);

    expect(reply.status).toBe(200);
    expect(partnerSchema.parse(reply.data).aliases).toEqual([]);
    // Sent again, it is done already (FIN-03 mục 6): one line of the log all the same.
    expect((await post(path, sent, requester)).status).toBe(200);
    expect(
      await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.PartnerAlias, action: EAuditAction.Delete },
      }),
    ).toMatchObject([
      {
        action: EAuditAction.Delete,
        before: { partnerId: partner.id, name: 'Sao Mai Group' },
        after: null,
      },
    ]);
  });
});
