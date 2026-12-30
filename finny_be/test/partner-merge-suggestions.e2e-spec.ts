import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  ECompanyStatus,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
  EPartnerCodeChangeStatus,
  EPartnerDuplicateSignal,
  EPartnerIdentityField,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerSearchMatchField,
  EPartnerStatus,
  EPermissionAction,
  ICreatePartnerMergeSuggestionResult,
  IPartner,
  IPartnerMergeSuggestion,
  IWorkingCompany,
  PARTNER_MERGE_REJECT_REASON_MAX_LENGTH,
  PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH,
} from '@finny/shared';
import { CompanyRole, UserStatus } from '@prisma/client';
import { z } from 'zod';
import { ENotificationKind } from '../src/modules/notifications/notification-kinds';
import { PartnerMisaRemindersService } from '../src/modules/partners/partner-misa-reminders.service';
import { createCompany, createUser, grantRole, signIn } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { addWalkInPartner, allowPartnerDirectory, partnerBody } from './support/partners';
import {
  createPartnerMergeSuggestionResultSchema,
  loginResultSchema,
  pageMetaSchema,
  partnerListItemSchema,
  partnerMergeSuggestionSchema,
  partnerMergeSuggestionSummarySchema,
  partnerSchema,
} from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

const { Pending, Merged, Rejected } = EPartnerMergeSuggestionStatus;

interface ISignedIn {
  id: string;
  token: string;
  /** The working company, sent with each write (FIN-01 QT-08 d). */
  companyId: string;
}

describe('FIN-03 UC 4.9: merge suggestions', () => {
  let app: ITestApp;
  let hoanLong: IWorkingCompany;
  /** An accountant of Hoàn Long, where the session works: decides (QT-19 f). */
  let accountant: ISignedIn;
  /** Holds another role there: suggests, never decides (UC 4.9 1c). */
  let requester: ISignedIn;

  const signInAt = async (company: IWorkingCompany, role: CompanyRole): Promise<ISignedIn> => {
    const user = await createUser(app, { defaultCompanyId: company.id, name: `Người ${role}` });
    await grantRole(app, user.id, company.id, role);
    const session = loginResultSchema.parse((await signIn(app, user.email)).data);
    return { id: user.id, token: session.accessToken, companyId: company.id };
  };

  const get = (path: string, as: ISignedIn = accountant): Promise<IReply> =>
    app.api.get(path, { token: as.token });
  const post = (path: string, body: object, as: ISignedIn = accountant): Promise<IReply> =>
    app.api.post(path, { token: as.token, companyId: as.companyId, body });

  const createPartner = async (
    code: string,
    name: string,
    body: object = {},
  ): Promise<IPartner> => {
    const reply = await post('/partners', partnerBody({ code, name, ...body }));
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  const findPartner = async (partner: IPartner): Promise<IPartner> =>
    partnerSchema.parse((await get(`/partners/${partner.id}`)).data);

  /** Written straight to the table: this suite is about the merge, not the account routes. */
  const addBankAccount = async (partner: IPartner, accountNo: string): Promise<void> => {
    const bank = await app.prisma.bank.upsert({
      where: { code: 'VCB' },
      update: {},
      create: {
        code: 'VCB',
        name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
        shortName: 'Vietcombank',
      },
    });
    await app.prisma.partnerBankAccount.create({
      data: { partnerId: partner.id, bankId: bank.id, accountNo, accountHolder: partner.name },
    });
  };

  const accountNumbersOf = async (partner: IPartner): Promise<string[]> => {
    const accounts = await app.prisma.partnerBankAccount.findMany({
      where: { partnerId: partner.id },
      orderBy: { accountNo: 'asc' },
    });
    return accounts.map(({ accountNo }) => accountNo);
  };

  const suggestReply = (first: IPartner, second: IPartner, as?: ISignedIn): Promise<IReply> =>
    post(
      '/partner-merge-suggestions',
      { firstPartnerId: first.id, secondPartnerId: second.id },
      as,
    );

  const suggest = async (
    first: IPartner,
    second: IPartner,
    as?: ISignedIn,
  ): Promise<ICreatePartnerMergeSuggestionResult> => {
    const reply = await suggestReply(first, second, as);
    expect(reply.status).toBe(201);
    return createPartnerMergeSuggestionResultSchema.parse(reply.data);
  };

  const confirm = (
    { id }: IPartnerMergeSuggestion,
    body: object,
    as?: ISignedIn,
  ): Promise<IReply> => post(`/partner-merge-suggestions/${id}/confirm`, body, as);

  const reject = (
    { id }: IPartnerMergeSuggestion,
    reason: string,
    as?: ISignedIn,
  ): Promise<IReply> => post(`/partner-merge-suggestions/${id}/reject`, { reason }, as);

  const read = async (
    { id }: IPartnerMergeSuggestion,
    as?: ISignedIn,
  ): Promise<IPartnerMergeSuggestion> => {
    const reply = await get(`/partner-merge-suggestions/${id}`, as);
    expect(reply.status).toBe(200);
    return partnerMergeSuggestionSchema.parse(reply.data);
  };

  const statusAndCode = ({ status, code }: IReply): [number, string | undefined] => [status, code];

  /** The merges and rejections of a suggestion the log holds. */
  const decisionsLoggedOf = ({ id }: IPartnerMergeSuggestion): Promise<number> =>
    app.prisma.auditLog.count({
      where: {
        objectType: EAuditObjectType.PartnerMergeSuggestion,
        objectId: id,
        action: { in: [EAuditAction.Approve, EAuditAction.Update] },
      },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    // A requester who may suggest a merge (QT-19 c), and decides none (QT-19 f).
    await allowPartnerDirectory(app, { [ECompanyRole.Requester]: [EPermissionAction.Create] });
    hoanLong = await createCompany(app, { code: 'HL', name: 'Công ty Hoàn Long' });
    accountant = await signInAt(hoanLong, CompanyRole.ACCOUNTANT);
    requester = await signInAt(hoanLong, CompanyRole.REQUESTER);
  });

  afterAll(() => app.close());

  it('answers only a signed-in user', async () => {
    const id = randomUUID();

    const replies = await Promise.all([
      app.api.get('/partner-merge-suggestions'),
      app.api.get(`/partner-merge-suggestions/${id}`),
      app.api.post('/partner-merge-suggestions', { body: {} }),
      app.api.post(`/partner-merge-suggestions/${id}/confirm`, { body: {} }),
      app.api.post(`/partner-merge-suggestions/${id}/reject`, { body: {} }),
    ]);

    expect(replies.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401]);
  });

  // P0-S3 of the FIN-03 plan.
  it('merges DT00131 into DT00125, which takes its names, roles, empty fields, group and account', async () => {
    const groupReply = await post('/partner-groups', { code: 'VT', name: 'Vật tư' });
    const vatTu = z.object({ id: z.uuid() }).parse(groupReply.data);
    const kept = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An', {
      taxCode: '0101234567',
      isSupplier: true,
      address: '12 Láng Hạ, Hà Nội',
    });
    const merged = await createPartner('DT00131', 'Cty Minh An', {
      taxCode: '0101234567',
      isCustomer: true,
      address: 'Số 5 Kim Mã, Hà Nội',
      phone: '0243 888 0002',
      groupIds: [vatTu.id],
    });
    await addBankAccount(merged, '0011004567890');

    const { suggestion, isExisting } = await suggest(merged, kept, requester);

    expect(isExisting).toBe(false);
    expect(suggestion).toMatchObject({
      first: { partner: { id: merged.id }, ifMerged: { aliasesAdded: ['Cty Minh An'] } },
      second: { partner: { id: kept.id }, ifMerged: { aliasesAdded: [kept.name] } },
      signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
      origin: EPartnerMergeSuggestionOrigin.UserSuggested,
      createdBy: { id: requester.id },
      status: Pending,
      suggestedKeepId: kept.id,
      identityMismatches: [],
      isBlockedByInternalCompany: false,
      decision: null,
      viewer: { canDecide: false },
    });
    expect(suggestion.first.bankAccounts.map(({ accountNo }) => accountNo)).toEqual([
      '0011004567890',
    ]);
    await expect(read(suggestion)).resolves.toMatchObject({ viewer: { canDecide: true } });

    const typo = await confirm(suggestion, { keepPartnerId: kept.id, typedCode: 'DT00125' });

    expect(statusAndCode(typo)).toEqual([400, EApiErrorCode.PartnerMergeCodeMismatch]);

    // Whatever its case, the spaces around it left out (UC 4.9 3c).
    const reply = await confirm(suggestion, { keepPartnerId: kept.id, typedCode: ' dt00131 ' });

    expect(reply.status).toBe(200);
    expect(partnerMergeSuggestionSchema.parse(reply.data)).toMatchObject({
      status: Merged,
      decision: {
        decidedBy: { id: accountant.id },
        rejectReason: null,
        mergedElsewhereInto: null,
        kept: { id: kept.id, code: 'DT00125', name: kept.name },
        merged: { id: merged.id, code: 'DT00131', name: 'Cty Minh An' },
        movedVoucherCount: 0,
        verificationNote: null,
        misaCompanies: [{ id: hoanLong.id, code: 'HL', name: 'Công ty Hoàn Long' }],
      },
      viewer: { canDecide: false },
    });
    await expect(findPartner(merged)).resolves.toMatchObject({
      status: EPartnerStatus.Merged,
      mergedInto: { id: kept.id, code: 'DT00125' },
    });
    await expect(findPartner(kept)).resolves.toMatchObject({
      status: EPartnerStatus.Active,
      aliases: ['Cty Minh An'],
      isCustomer: true,
      isSupplier: true,
      address: '12 Láng Hạ, Hà Nội',
      phone: merged.phone,
      groups: [{ id: vatTu.id, code: 'VT' }],
    });
    await expect(accountNumbersOf(kept)).resolves.toEqual(['0011004567890']);
    const picker = await get('/partners?isMerged=false');
    expect(
      z
        .array(partnerListItemSchema)
        .parse(picker.data)
        .map(({ code }) => code),
    ).toEqual(['DT00125']);
    // QT-14 e: the partner merged as it was.
    const { mergedPartnerSnapshot } = await app.prisma.partnerMergeSuggestion.findUniqueOrThrow({
      where: { id: suggestion.id },
      select: { mergedPartnerSnapshot: true },
    });
    expect(mergedPartnerSnapshot).toMatchObject({
      code: 'DT00131',
      status: EPartnerStatus.Active,
      mergedInto: null,
      updatedAt: merged.updatedAt,
      bankAccounts: [{ accountNo: '0011004567890' }],
    });
  });

  it('answers the same decision sent again as made, once, and only to who made it (FIN-03 mục 6)', async () => {
    const colleague = await signInAt(hoanLong, CompanyRole.CHIEF_ACCOUNTANT);
    const kept = await createPartner('DT00126', 'In Hoa Sen', { taxCode: '0101234567' });
    const merged = await createPartner('DT00136', 'Công ty In Hoa Sen', { taxCode: '0109999999' });
    const other = await createPartner('DT00150', 'In Hoa Sen Hà Nội');
    const { suggestion } = await suggest(merged, kept);
    const merge = {
      keepPartnerId: kept.id,
      typedCode: 'DT00136',
      verificationNote: 'Gọi điện xác nhận',
    };

    const first = await confirm(suggestion, merge);
    const again = await confirm(suggestion, merge);

    expect([first.status, again.status]).toEqual([200, 200]);
    expect(again.data).toEqual(first.data);
    await expect(decisionsLoggedOf(suggestion)).resolves.toBe(1);
    const others = [
      await confirm(suggestion, merge, colleague),
      await confirm(suggestion, { ...merge, verificationNote: 'Đã gặp đối tác' }),
      await confirm(suggestion, { ...merge, keepPartnerId: merged.id, typedCode: 'DT00126' }),
      await reject(suggestion, 'Hai đơn vị khác nhau'),
    ];
    expect(others.map(statusAndCode)).toEqual(
      others.map(() => [409, EApiErrorCode.PartnerMergeSuggestionDecided]),
    );

    const pair = (await suggest(kept, other)).suggestion;
    const rejections = [
      await reject(pair, 'Hai đơn vị khác nhau'),
      await reject(pair, '  Hai đơn vị khác nhau  '),
    ];

    expect(rejections.map(({ status }) => status)).toEqual([200, 200]);
    expect(rejections[1]?.data).toEqual(rejections[0]?.data);
    await expect(decisionsLoggedOf(pair)).resolves.toBe(1);
    expect(statusAndCode(await reject(pair, 'Hai đơn vị khác nhau', colleague))).toEqual([
      409,
      EApiErrorCode.PartnerMergeSuggestionDecided,
    ]);
  });

  it('makes one merge pressed twice at once a single time (FIN-03 mục 6)', async () => {
    const kept = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An');
    for (let round = 1; round <= ROUNDS; round += 1) {
      const code = `DT0013${round}`;
      const merged = await createPartner(code, `Cty Minh An ${round}`);
      const { suggestion } = await suggest(merged, kept);
      const merge = { keepPartnerId: kept.id, typedCode: code };

      const replies = await Promise.all([confirm(suggestion, merge), confirm(suggestion, merge)]);

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      await expect(decisionsLoggedOf(suggestion)).resolves.toBe(1);
    }
  });

  it('finds the kept partner by the code of the one merged into it, and never gives that code to a new partner (QT-14 a, b)', async () => {
    const kept = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An');
    const merged = await createPartner('DT00131', 'Cty Minh An');
    const { suggestion } = await suggest(merged, kept);
    expect(
      (await confirm(suggestion, { keepPartnerId: kept.id, typedCode: 'DT00131' })).status,
    ).toBe(200);

    const found = await get(`/partners?status=${EPartnerStatus.Active}&q=DT00131`);
    const reply = await post(
      '/partners',
      partnerBody({ code: 'DT00131', name: 'Công ty Minh An' }),
    );

    // QT-14 b: the list writes "DT00131 đã gộp vào đối tác này" under DT00125.
    expect(
      z
        .array(partnerListItemSchema)
        .parse(found.data)
        .map(({ code, searchMatches }) => ({ code, searchMatches })),
    ).toEqual([
      {
        code: 'DT00125',
        searchMatches: [
          { field: EPartnerSearchMatchField.MergedCode, value: 'DT00131', bankName: null },
        ],
      },
    ]);
    // QT-14 a, QT-01: the code stays with the partner merged.
    expect(statusAndCode(reply)).toEqual([409, EApiErrorCode.PartnerCodeTaken]);
    await expect(app.prisma.partner.count()).resolves.toBe(2);
  });

  it('rejects the waiting suggestions and code change of the partner merged, and repoints the ones merged into it (QT-13.5, QT-13.6)', async () => {
    const kept = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An');
    const merged = await createPartner('DT00131', 'Cty Minh An');
    const older = await createPartner('DT00141', 'Minh An cũ');
    const other = await createPartner('DT00150', 'Minh An Hà Nội');
    const first = (await suggest(older, merged)).suggestion;
    expect((await confirm(first, { keepPartnerId: merged.id, typedCode: 'DT00141' })).status).toBe(
      200,
    );
    const withMerged = (await suggest(merged, other)).suggestion;
    const withKept = (await suggest(kept, other)).suggestion;
    const pair = (await suggest(merged, kept)).suggestion;
    await app.prisma.partnerCodeChange.create({
      data: {
        partnerId: merged.id,
        oldCode: 'DT00131',
        newCode: 'DT-MINHAN',
        reason: 'Chuẩn hoá mã theo tên viết tắt',
        approverCompanyId: hoanLong.id,
        submittedById: requester.id,
      },
    });

    const reply = await confirm(pair, { keepPartnerId: kept.id, typedCode: 'DT00131' });

    expect(reply.status).toBe(200);
    await expect(read(withMerged)).resolves.toMatchObject({
      status: Rejected,
      decision: {
        decidedBy: null,
        rejectReason: null,
        mergedElsewhereInto: { id: kept.id, code: 'DT00125' },
        kept: null,
        merged: null,
        misaCompanies: [],
      },
      viewer: { canDecide: false },
    });
    await expect(read(withKept)).resolves.toMatchObject({ status: Pending, decision: null });
    await expect(findPartner(older)).resolves.toMatchObject({ mergedInto: { code: 'DT00125' } });
    await expect(findPartner(kept)).resolves.toMatchObject({
      aliases: ['Cty Minh An', 'Minh An cũ'],
    });
    const change = await app.prisma.partnerCodeChange.findFirstOrThrow({
      where: { partnerId: merged.id },
      select: { status: true, closedAt: true, mergedIntoId: true },
    });
    expect(change).toMatchObject({
      status: EPartnerCodeChangeStatus.Rejected,
      mergedIntoId: kept.id,
    });
    expect(change.closedAt).toBeInstanceOf(Date);
  });

  it('moves nothing and leaves the suggestion waiting when the merge fails halfway (UC 4.9 4a)', async () => {
    const kept = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An', {
      taxCode: '0101234567',
      isSupplier: true,
    });
    const merged = await createPartner('DT00131', 'Cty Minh An', {
      taxCode: '0101234567',
      phone: '0243 888 0002',
    });
    const other = await createPartner('DT00150', 'Minh An Hà Nội');
    await addBankAccount(merged, '0011004567890');
    const withOther = (await suggest(merged, other)).suggestion;
    const pair = (await suggest(merged, kept)).suggestion;
    await app.prisma.partnerCodeChange.create({
      data: {
        partnerId: merged.id,
        oldCode: 'DT00131',
        newCode: 'DT-MINHAN',
        reason: 'Chuẩn hoá mã theo tên viết tắt',
        approverCompanyId: hoanLong.id,
        submittedById: requester.id,
      },
    });
    const partnersBefore = await Promise.all([findPartner(kept), findPartner(merged)]);
    const countsBefore = await Promise.all([
      app.prisma.notificationOutbox.count(),
      app.prisma.auditLog.count(),
    ]);
    const body = { keepPartnerId: kept.id, typedCode: 'DT00131' };
    // The last step of the merge fails, after every other write of its transaction.
    const failure = jest
      .spyOn(app.get(PartnerMisaRemindersService), 'recordMerge')
      .mockRejectedValueOnce(new Error('The connection to the database was lost'));

    const reply = await confirm(pair, body);
    failure.mockRestore();

    expect(statusAndCode(reply)).toEqual([500, EApiErrorCode.Internal]);
    await expect(read(pair)).resolves.toMatchObject({
      status: Pending,
      decision: null,
      viewer: { canDecide: true },
    });
    await expect(read(withOther)).resolves.toMatchObject({ status: Pending, decision: null });
    await expect(Promise.all([findPartner(kept), findPartner(merged)])).resolves.toEqual(
      partnersBefore,
    );
    await expect(accountNumbersOf(kept)).resolves.toEqual([]);
    await expect(accountNumbersOf(merged)).resolves.toEqual(['0011004567890']);
    await expect(
      app.prisma.partnerCodeChange.findFirstOrThrow({
        where: { partnerId: merged.id },
        select: { status: true, closedAt: true, mergedIntoId: true },
      }),
    ).resolves.toEqual({
      status: EPartnerCodeChangeStatus.Pending,
      closedAt: null,
      mergedIntoId: null,
    });
    // No notice and no line of the log: they were written in the transaction undone.
    await expect(
      Promise.all([app.prisma.notificationOutbox.count(), app.prisma.auditLog.count()]),
    ).resolves.toEqual(countsBefore);

    // "Hãy thử lại": the same confirmation then merges.
    const retried = await confirm(pair, body);

    expect(retried.status).toBe(200);
    expect(partnerMergeSuggestionSchema.parse(retried.data)).toMatchObject({ status: Merged });
    await expect(findPartner(merged)).resolves.toMatchObject({ status: EPartnerStatus.Merged });
  });

  it('reminds the chief accountant to merge in MISA too, once, and tells a locked submitter nothing (QT-13.7 c, QT-24.1 e)', async () => {
    const chief = await signInAt(hoanLong, CompanyRole.CHIEF_ACCOUNTANT);
    const ceo = await signInAt(hoanLong, CompanyRole.CEO);
    const kept = await createPartner('DT00125', 'Công ty TNHH Vật tư Minh An');
    const merged = await createPartner('DT00131', 'Cty Minh An');
    const older = await createPartner('DT00141', 'Minh An cũ');
    const sendCodeChange = (partner: IPartner, submittedById: string) =>
      app.prisma.partnerCodeChange.create({
        data: {
          partnerId: partner.id,
          oldCode: partner.code,
          newCode: `${partner.code}-MOI`,
          reason: 'Chuẩn hoá mã theo tên viết tắt',
          approverCompanyId: hoanLong.id,
          submittedById,
        },
      });
    await sendCodeChange(merged, requester.id);
    await sendCodeChange(older, accountant.id);
    await app.prisma.user.update({
      where: { id: requester.id },
      data: { status: UserStatus.LOCKED },
    });
    const misaReminders = () =>
      app.prisma.notificationOutbox.findMany({
        where: { kind: ENotificationKind.PartnerMergeMisaReminder },
        orderBy: { createdAt: 'asc' },
      });
    const rejectedNotices = () =>
      app.prisma.notificationOutbox.findMany({
        where: { kind: ENotificationKind.PartnerCodeChangeRejected },
      });
    const first = (await suggest(merged, kept)).suggestion;

    expect((await confirm(first, { keepPartnerId: kept.id, typedCode: 'DT00131' })).status).toBe(
      200,
    );

    await expect(misaReminders()).resolves.toMatchObject([
      {
        recipientUserIds: [chief.id],
        payload: {
          companyNames: ['Công ty Hoàn Long'],
          mergedCode: 'DT00131',
          keptCode: 'DT00125',
          link: `https://finny.test/catalogs/partners/merge-suggestions/${first.id}`,
        },
      },
    ]);
    await expect(rejectedNotices()).resolves.toEqual([]);

    // With no chief accountant left, the CEO of the company (FIN-04 QT-44 c); an active submitter
    // is told of the request rejected.
    await app.prisma.user.update({ where: { id: chief.id }, data: { status: UserStatus.LOCKED } });
    const second = (await suggest(older, kept)).suggestion;

    expect((await confirm(second, { keepPartnerId: kept.id, typedCode: 'DT00141' })).status).toBe(
      200,
    );

    const reminded = await misaReminders();
    expect(reminded.map(({ recipientUserIds }) => recipientUserIds)).toEqual([
      [chief.id],
      [ceo.id],
    ]);
    await expect(rejectedNotices()).resolves.toMatchObject([
      {
        recipientUserIds: [accountant.id],
        payload: { oldCode: 'DT00141', reason: 'Đối tác đã gộp vào DT00125' },
      },
    ]);
  });

  it('blocks a pair that differs in its internal company, which is still rejected and suggested again (QT-13.1, QT-23)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const internal = await createPartner('DT00141', 'Công ty Mindra', {
      taxCode: '0108888888',
      internalCompanyId: mindra.id,
    });
    const outside = await createPartner('DT00142', 'Mindra', { taxCode: '0108888888' });
    const { suggestion } = await suggest(internal, outside);
    expect(suggestion.isBlockedByInternalCompany).toBe(true);

    const blocked = await confirm(suggestion, { keepPartnerId: internal.id, typedCode: 'DT00142' });
    const blank = await reject(suggestion, '   ');

    expect(statusAndCode(blocked)).toEqual([409, EApiErrorCode.PartnerMergeBlocked]);
    expect(statusAndCode(blank)).toEqual([400, EApiErrorCode.ValidationFailed]);

    const reply = await reject(suggestion, '  Hai đơn vị khác nhau  ');

    expect(reply.status).toBe(200);
    expect(partnerMergeSuggestionSchema.parse(reply.data)).toMatchObject({
      status: Rejected,
      decision: {
        decidedBy: { id: accountant.id },
        rejectReason: 'Hai đơn vị khác nhau',
        mergedElsewhereInto: null,
        kept: null,
        merged: null,
        movedVoucherCount: null,
        misaCompanies: [],
      },
    });
    await expect(findPartner(outside)).resolves.toMatchObject({ status: EPartnerStatus.Active });
    const twice = await reject(suggestion, 'Lần nữa');
    expect(statusAndCode(twice)).toEqual([409, EApiErrorCode.PartnerMergeSuggestionDecided]);
    // QT-18: the rejection is logged once, with its reason; the one refused leaves no line.
    await expect(
      app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.PartnerMergeSuggestion, objectId: suggestion.id },
        select: { action: true, actorId: true, before: true, after: true },
      }),
    ).resolves.toEqual([
      {
        action: EAuditAction.Update,
        actorId: accountant.id,
        before: { status: Pending },
        after: { status: Rejected, rejectReason: 'Hai đơn vị khác nhau' },
      },
    ]);

    const renewed = await suggest(outside, internal, requester);

    expect(renewed.isExisting).toBe(false);
    expect(renewed.suggestion.id).not.toBe(suggestion.id);
    await expect(read(suggestion)).resolves.toMatchObject({ status: Rejected });
  });

  it('tells that both partners are marked as one company of the group, one tax code (QT-06 c)', async () => {
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const marked = { internalCompanyId: mindra.id };
    const first = await createPartner('DT00141', 'Mindra', { ...marked, taxCode: '0108888888' });
    const second = await createPartner('DT00142', 'Cty Phần mềm M', {
      ...marked,
      taxCode: '0109999999',
    });
    const outside = await createPartner('DT00143', 'Mindra JSC', { taxCode: '0108888888' });

    const same = (await suggest(first, second)).suggestion;
    const other = (await suggest(first, outside)).suggestion;

    expect(same).toMatchObject({
      signals: [EPartnerDuplicateSignal.TaxCode],
      sharesInternalCompany: true,
    });
    expect(other.sharesInternalCompany).toBe(false);
    const listed = z
      .array(partnerMergeSuggestionSummarySchema)
      .parse((await get('/partner-merge-suggestions')).data);
    expect(listed.find(({ id }) => id === same.id)?.sharesInternalCompany).toBe(true);
  });

  it('asks for a verification note when the tax codes differ, and keeps it (QT-13.2)', async () => {
    const kept = await createPartner('DT00126', 'In Hoa Sen', { taxCode: '0101234567' });
    const merged = await createPartner('DT00136', 'Công ty In Hoa Sen', { taxCode: '0109999999' });
    const { suggestion } = await suggest(merged, kept);
    expect(suggestion.identityMismatches).toEqual([EPartnerIdentityField.TaxCode]);
    const body = { keepPartnerId: kept.id, typedCode: 'DT00136' };

    const blank = await confirm(suggestion, { ...body, verificationNote: '   ' });

    expect(statusAndCode(blank)).toEqual([400, EApiErrorCode.PartnerMergeVerificationRequired]);

    const reply = await confirm(suggestion, { ...body, verificationNote: 'Gọi điện xác nhận' });

    expect(reply.status).toBe(200);
    expect(partnerMergeSuggestionSchema.parse(reply.data).decision).toMatchObject({
      verificationNote: 'Gọi điện xác nhận',
    });
    await expect(findPartner(kept)).resolves.toMatchObject({ taxCode: '0101234567' });
  });

  it('keeps the partner the accountant chooses, the newer one too', async () => {
    const older = await createPartner('DT00125', 'Minh An');
    const newer = await createPartner('DT00131', 'Cty Minh An');
    const { suggestion } = await suggest(newer, older);
    expect(suggestion.suggestedKeepId).toBe(older.id);

    const reply = await confirm(suggestion, { keepPartnerId: newer.id, typedCode: 'DT00125' });

    expect(reply.status).toBe(200);
    await expect(findPartner(older)).resolves.toMatchObject({
      status: EPartnerStatus.Merged,
      mergedInto: { code: 'DT00131' },
    });
    await expect(findPartner(newer)).resolves.toMatchObject({ aliases: ['Minh An'] });
  });

  it('lets only an accountant or a chief accountant of an active working company decide (QT-19 f)', async () => {
    const kept = await createPartner('DT00125', 'Minh An');
    const merged = await createPartner('DT00131', 'Cty Minh An');
    const { suggestion } = await suggest(merged, kept, requester);
    const chief = await signInAt(hoanLong, CompanyRole.CHIEF_ACCOUNTANT);
    const mindra = await createCompany(app, { code: 'MDR', name: 'Công ty Mindra' });
    const elsewhere = await signInAt(mindra, CompanyRole.CASHIER);
    await grantRole(app, elsewhere.id, hoanLong.id, CompanyRole.ACCOUNTANT);
    const body = { keepPartnerId: kept.id, typedCode: 'DT00131' };

    const refused = [
      await confirm(suggestion, body, requester),
      await reject(suggestion, 'Không phải', requester),
      // An accountant of Hoàn Long, working in Mindra now.
      await confirm(suggestion, body, elsewhere),
    ];

    expect(refused.map(statusAndCode)).toEqual([
      [403, EApiErrorCode.PermissionDenied],
      [403, EApiErrorCode.PermissionDenied],
      [403, EApiErrorCode.PermissionDenied],
    ]);
    await expect(read(suggestion, requester)).resolves.toMatchObject({
      status: Pending,
      viewer: { canDecide: false },
    });
    await expect(read(suggestion, chief)).resolves.toMatchObject({ viewer: { canDecide: true } });

    await app.prisma.company.update({
      where: { id: hoanLong.id },
      data: { status: ECompanyStatus.Inactive },
    });

    const inactive = await confirm(suggestion, body, chief);

    expect(statusAndCode(inactive)).toEqual([403, EApiErrorCode.CompanyInactive]);
    await expect(read(suggestion, chief)).resolves.toMatchObject({
      status: Pending,
      viewer: { canDecide: false },
    });
  });

  it('answers with the waiting suggestion of a pair, in either order, and refuses a pair it cannot make (UC 4.9 1a, 1b, 1d)', async () => {
    const kept = await createPartner('DT00125', 'Minh An');
    const merged = await createPartner('DT00131', 'Cty Minh An');
    const third = await createPartner('DT00150', 'Minh An Hà Nội');
    const { suggestion } = await suggest(merged, kept);

    const existing = await suggest(kept, merged, requester);

    expect(existing).toMatchObject({
      isExisting: true,
      suggestion: { id: suggestion.id, viewer: { canDecide: false } },
    });

    await confirm(suggestion, { keepPartnerId: kept.id, typedCode: 'DT00131' });
    const replies = [
      await suggestReply(kept, kept),
      await post('/partner-merge-suggestions', {
        firstPartnerId: kept.id,
        secondPartnerId: randomUUID(),
      }),
      await suggestReply(third, merged),
      await post('/partner-merge-suggestions', {
        firstPartnerId: 'DT00125',
        secondPartnerId: kept.id,
      }),
    ];

    expect(replies.map(statusAndCode)).toEqual([
      [400, EApiErrorCode.PartnerMergeSamePartner],
      [404, EApiErrorCode.NotFound],
      [409, EApiErrorCode.PartnerMerged],
      [400, EApiErrorCode.ValidationFailed],
    ]);
  });

  it('makes no suggestion with "Khách lẻ", whichever of the pair it is (UC 4.9 1e, QT-37 b)', async () => {
    const walkIn = await addWalkInPartner(app);
    const other = await createPartner('DT00125', 'Khách lẻ Hà Nội');
    const pair = (firstPartnerId: string, secondPartnerId: string) =>
      post('/partner-merge-suggestions', { firstPartnerId, secondPartnerId });

    const replies = [await pair(walkIn.id, other.id), await pair(other.id, walkIn.id)];

    expect(replies.map(statusAndCode)).toEqual(Array(2).fill([409, EApiErrorCode.PartnerIsWalkIn]));
    expect(await app.prisma.partnerMergeSuggestion.count()).toBe(0);
  });

  it('refuses to confirm or reject what it cannot find or read', async () => {
    const kept = await createPartner('DT00125', 'Minh An');
    const merged = await createPartner('DT00131', 'Cty Minh An');
    const stranger = await createPartner('DT00150', 'Minh An Hà Nội');
    const { suggestion } = await suggest(merged, kept);
    const unknown = { ...suggestion, id: randomUUID() };

    const replies = [
      await confirm(unknown, { keepPartnerId: kept.id, typedCode: 'DT00131' }),
      await reject(unknown, 'Không phải'),
      await get(`/partner-merge-suggestions/${unknown.id}`),
      await confirm(suggestion, { keepPartnerId: stranger.id, typedCode: 'DT00131' }),
      await confirm(suggestion, { keepPartnerId: kept.id }),
      await confirm(suggestion, { keepPartnerId: kept.id, typedCode: '  ' }),
      await confirm(suggestion, {
        keepPartnerId: kept.id,
        typedCode: 'DT00131',
        verificationNote: 'x'.repeat(PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH + 1),
      }),
      await reject(suggestion, 'x'.repeat(PARTNER_MERGE_REJECT_REASON_MAX_LENGTH + 1)),
      await get('/partner-merge-suggestions?status=DONE'),
    ];

    expect(replies.map(statusAndCode)).toEqual([
      [404, EApiErrorCode.NotFound],
      [404, EApiErrorCode.NotFound],
      [404, EApiErrorCode.NotFound],
      [400, EApiErrorCode.BadRequest],
      [400, EApiErrorCode.ValidationFailed],
      [400, EApiErrorCode.ValidationFailed],
      [400, EApiErrorCode.ValidationFailed],
      [400, EApiErrorCode.ValidationFailed],
      [400, EApiErrorCode.ValidationFailed],
    ]);
    await expect(read(suggestion)).resolves.toMatchObject({ status: Pending });
  });

  it('lists those waiting oldest first and the others newest first, a page at a time, and finds them by a partner (UC 4.1 step 7)', async () => {
    const [a, b, c, d] = [
      await createPartner('DT00001', 'An Phát'),
      await createPartner('DT00002', 'Bình Minh'),
      await createPartner('DT00003', 'Cửu Long'),
      await createPartner('DT00004', 'Đông Á'),
    ];
    const third = (await suggest(a, b, requester)).suggestion;
    const second = (await suggest(c, d)).suggestion;
    const first = (await suggest(a, c)).suggestion;
    // A minute apart, the last made dated first: the order follows the dates, not the inserts.
    for (const [minute, { id }] of [first, second, third].entries()) {
      await app.prisma.partnerMergeSuggestion.update({
        where: { id },
        data: { createdAt: new Date(Date.UTC(2027, 0, 5, 2, minute)) },
      });
    }
    await reject(second, 'Khác nhau');
    const list = async (query: string): Promise<{ ids: string[]; total: number }> => {
      const reply = await get(`/partner-merge-suggestions${query}`);
      expect(reply.status).toBe(200);
      return {
        ids: z
          .array(partnerMergeSuggestionSummarySchema)
          .parse(reply.data)
          .map(({ id }) => id),
        total: z.object({ meta: pageMetaSchema }).parse(reply.body).meta.total,
      };
    };

    await expect(list(`?status=${Pending}`)).resolves.toEqual({
      ids: [first.id, third.id],
      total: 2,
    });
    // The step gives the order of the other statuses; every status together follows it.
    await expect(list('')).resolves.toEqual({ ids: [third.id, second.id, first.id], total: 3 });
    await expect(list('?page=2&limit=2')).resolves.toEqual({ ids: [first.id], total: 3 });
    await reject(first, 'Khác nhau');
    await expect(list(`?status=${Rejected}`)).resolves.toEqual({
      ids: [second.id, first.id],
      total: 2,
    });

    // `third` pairs An Phát and Bình Minh, `second` Cửu Long and Đông Á, `first` An Phát and Cửu Long.
    const find = (words: string, more = '') => list(`?q=${encodeURIComponent(words)}${more}`);
    await expect(find('cuu long')).resolves.toEqual({ ids: [second.id, first.id], total: 2 });
    await expect(find(' ĐÔNG á ')).resolves.toEqual({ ids: [second.id], total: 1 });
    await expect(find('dt00001')).resolves.toEqual({ ids: [third.id, first.id], total: 2 });
    await expect(find('dt00001', `&status=${Pending}`)).resolves.toEqual({
      ids: [third.id],
      total: 1,
    });
    await expect(find('dt0000', '&page=2&limit=2')).resolves.toEqual({
      ids: [first.id],
      total: 3,
    });
    await expect(find('Hoa Sen')).resolves.toEqual({ ids: [], total: 0 });
    // A wildcard of the database is a character like another.
    await expect(find('DT%')).resolves.toEqual({ ids: [], total: 0 });
    expect((await get(`/partner-merge-suggestions?q=${'x'.repeat(256)}`)).code).toBe(
      EApiErrorCode.ValidationFailed,
    );
  });

  it('lets one of two accountants confirming at once through, never both', async () => {
    const other = await signInAt(hoanLong, CompanyRole.ACCOUNTANT);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const a = await createPartner(`A${round}`, `Đối tác A${round}`);
      const b = await createPartner(`B${round}`, `Đối tác B${round}`);
      const { suggestion } = await suggest(b, a);

      const replies = await Promise.all([
        confirm(suggestion, { keepPartnerId: a.id, typedCode: b.code }),
        confirm(suggestion, { keepPartnerId: b.id, typedCode: a.code }, other),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.PartnerMergeSuggestionDecided,
      );
      const pair = await app.prisma.partner.findMany({
        where: { id: { in: [a.id, b.id] } },
        select: { status: true },
      });
      expect(pair.map(({ status }) => status).sort()).toEqual([
        EPartnerStatus.Active,
        EPartnerStatus.Merged,
      ]);
    }
  });

  it('lets one of two merges of the same partner through, and rejects the other suggestion', async () => {
    const other = await signInAt(hoanLong, CompanyRole.ACCOUNTANT);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const a = await createPartner(`A${round}`, `Đối tác A${round}`);
      const shared = await createPartner(`B${round}`, `Đối tác B${round}`);
      const c = await createPartner(`C${round}`, `Đối tác C${round}`);
      const intoA = (await suggest(shared, a)).suggestion;
      const intoC = (await suggest(shared, c)).suggestion;

      const replies = await Promise.all([
        confirm(intoA, { keepPartnerId: a.id, typedCode: shared.code }),
        confirm(intoC, { keepPartnerId: c.id, typedCode: shared.code }, other),
      ]);

      expect(replies.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect(replies.find(({ status }) => status === 409)?.code).toBe(
        EApiErrorCode.PartnerMergeSuggestionDecided,
      );
      const winner = replies[0].status === 200 ? a : c;
      const [first, second] = [await read(intoA), await read(intoC)];
      expect([first.status, second.status].sort()).toEqual([Merged, Rejected]);
      expect([first, second].find(({ status }) => status === Rejected)?.decision).toMatchObject({
        mergedElsewhereInto: { id: winner.id },
      });
      await expect(findPartner(shared)).resolves.toMatchObject({
        status: EPartnerStatus.Merged,
        mergedInto: { id: winner.id },
      });
    }
  });

  it('makes one suggestion when two people suggest a pair at once', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const a = await createPartner(`A${round}`, `Đối tác A${round}`);
      const b = await createPartner(`B${round}`, `Đối tác B${round}`);

      const replies = await Promise.all([suggestReply(a, b), suggestReply(b, a, requester)]);

      expect(replies.map(({ status }) => status)).toEqual([201, 201]);
      const results = replies.map(({ data }) =>
        createPartnerMergeSuggestionResultSchema.parse(data),
      );
      expect(new Set(results.map(({ suggestion }) => suggestion.id)).size).toBe(1);
      expect(results.map(({ isExisting }) => isExisting).sort()).toEqual([false, true]);
    }
  });
});
