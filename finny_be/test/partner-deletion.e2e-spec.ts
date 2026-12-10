import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerCodeChangeStatus,
  EPartnerKind,
  EPermissionAction,
  IPartner,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  createPartnerMergeSuggestionResultSchema,
  partnerCodeChangeSchema,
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

  it('keeps the partners of a confirmed merge, kept or merged (3b)', async () => {
    const kept = await create({ code: 'KH-01', name: 'Cty Sao Mai' });
    const merged = await create({ code: 'KH-02', name: 'Cty Sao Mai Hà Nội' });
    await mergeThroughSuggestion(app, kept, merged);

    expect((await remove(kept)).code).toBe(EApiErrorCode.PartnerInConfirmedMerge);
    expect((await remove(merged)).code).toBe(EApiErrorCode.PartnerMerged);
    expect(await app.prisma.partner.count({ where: { deletedAt: { not: null } } })).toBe(0);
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
    expect((await remove(partner)).status).toBe(404);
  });

  it('removes an alias by its name, with the Update cell, and logs it (QT-18)', async () => {
    const partner = await create({ code: 'KH-01', name: 'Cty Sao Mai' });
    await post(`/partners/${partner.id}/aliases`, { name: 'Sao Mai Group' });
    const requester = await registerAt(app, hoanLong, [CompanyRole.REQUESTER]);
    const manager = await registerAt(app, hoanLong, [CompanyRole.MANAGER]);
    const path = `/partners/${partner.id}/aliases/remove`;

    expect((await post(path, { name: 'Sao Mai Group' }, manager)).status).toBe(403);
    const reply = await post(path, { name: '  sao mai   GROUP ' }, requester);

    expect(reply.status).toBe(200);
    expect(partnerSchema.parse(reply.data).aliases).toEqual([]);
    expect((await post(path, { name: 'Sao Mai Group' }, requester)).status).toBe(404);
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
