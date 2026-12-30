import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EPartnerDuplicateSignal,
  EPartnerMergeSuggestionOrigin,
  EPartnerKind,
  EPartnerStatus,
  EPermissionAction,
  IPartnerMerge,
  IPartnerMergeSnapshot,
  maskPartnerNumber,
} from '@finny/shared';
import { CompanyRole, Partner } from '@prisma/client';
import { createCompany, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  addSupplier,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
  paymentLines,
  registerClerk,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { allowPartnerDirectory } from './support/partners';
import {
  createPartnerMergeSuggestionResultSchema,
  partnerMergeSchema,
  partnerMergeSnapshotSchema,
} from './support/schemas';

const { View, Create, Update, Delete, Post } = EPermissionAction;
const NOTE = 'Đã gọi điện xác minh hai mã là một công ty';

/** "Lịch sử gộp" of the partner page and "Xem bản chụp" of a merge (UC 4.3 step 6, QT-14 e, f). */
describe('FIN-03 UC 4.3 step 6: the merges of a partner (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;

  type TReader = Pick<IClerk, 'token' | 'companyId'>;

  const get = (path: string, { token, companyId }: TReader = clerk): Promise<IReply> =>
    app.api.get(path, { token, companyId });

  const addDraft = async (postingDate?: string): Promise<{ id: string; version: number }> => {
    const over = postingDate === undefined ? {} : { postingDate };
    const reply = await api.create({ ...entryOf(books, paymentLines(books), over), post: false });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  /** Merges `merged` into `kept`, and gives the id of the merge. */
  const merge = async (
    kept: Partner,
    merged: Partner,
    verificationNote?: string,
  ): Promise<string> => {
    const as = { token: clerk.token, companyId: clerk.companyId };
    const suggested = await app.api.post('/partner-merge-suggestions', {
      ...as,
      body: { firstPartnerId: merged.id, secondPartnerId: kept.id },
    });
    const { id } = createPartnerMergeSuggestionResultSchema.parse(suggested.data).suggestion;
    const reply = await app.api.post(`/partner-merge-suggestions/${id}/confirm`, {
      ...as,
      body: { keepPartnerId: kept.id, typedCode: merged.code, verificationNote },
    });
    expect(reply.status).toBe(200);
    return id;
  };

  const mergesOf = async (partner: Partner): Promise<IPartnerMerge[]> => {
    const reply = await get(`/partners/${partner.id}/merges`);
    expect(reply.status).toBe(200);
    return partnerMergeSchema.array().parse(reply.data);
  };

  const readSnapshot = async (
    partner: Partner,
    mergeId: string,
    as?: TReader,
  ): Promise<IPartnerMergeSnapshot> => {
    const reply = await get(`/partners/${partner.id}/merges/${mergeId}/snapshot`, as);
    expect(reply.status).toBe(200);
    return partnerMergeSnapshotSchema.parse(reply.data);
  };

  const refOf = ({ id, code, name }: Partner) => ({ id, code, name });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    await allowPartnerDirectory(app);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
    ]);
    api = journalApi(app.api, clerk);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('US-04 H18 lists a merge on the pages of both partners, newest first', async () => {
    const { minhAn, songHong } = books.partners;
    const third = await addSupplier(app, clerk, 'DT00170', 'Cty Sông Hồng');
    const aside = await addSupplier(app, clerk, 'DT00171', 'In Hoa Sen');
    await app.prisma.partner.update({ where: { id: third.id }, data: { taxCode: '0101234567' } });
    await app.prisma.partner.update({
      where: { id: songHong.id },
      data: { taxCode: '0108765432' },
    });
    await addDraft();
    const earlier = await merge(songHong, minhAn);
    const later = await merge(songHong, third, NOTE);

    const ofKept = await mergesOf(songHong);

    expect(ofKept.map(({ id }) => id)).toEqual([later, earlier]);
    expect(ofKept[0]).toMatchObject({
      merged: refOf(third),
      kept: refOf(songHong),
      signals: [EPartnerDuplicateSignal.SameName],
      sharesInternalCompany: false,
      origin: EPartnerMergeSuggestionOrigin.UserSuggested,
      confirmedBy: { id: clerk.userId },
      verificationNote: NOTE,
      movedVoucherCount: 0,
    });
    expect(ofKept[1]).toMatchObject({
      merged: refOf(minhAn),
      signals: [],
      verificationNote: null,
      movedVoucherCount: 1,
    });
    await expect(mergesOf(minhAn)).resolves.toEqual([ofKept[1]]);
    await expect(mergesOf(third)).resolves.toEqual([ofKept[0]]);
    await expect(mergesOf(aside)).resolves.toEqual([]);
  });

  it('US-04 E25 leaves out a suggestion that waits and one that was rejected', async () => {
    const { minhAn, songHong } = books.partners;
    const as = { token: clerk.token, companyId: clerk.companyId };
    const suggest = async (): Promise<string> => {
      const reply = await app.api.post('/partner-merge-suggestions', {
        ...as,
        body: { firstPartnerId: minhAn.id, secondPartnerId: songHong.id },
      });
      return createPartnerMergeSuggestionResultSchema.parse(reply.data).suggestion.id;
    };
    const rejected = await suggest();
    await app.api.post(`/partner-merge-suggestions/${rejected}/reject`, {
      ...as,
      body: { reason: 'Hai công ty khác nhau' },
    });
    const waiting = await suggest();

    await expect(mergesOf(minhAn)).resolves.toEqual([]);
    const snapshots = await Promise.all(
      [rejected, waiting].map((id) => get(`/partners/${minhAn.id}/merges/${id}/snapshot`)),
    );
    expect(snapshots.map(({ status }) => status)).toEqual([404, 404]);
  });

  it('US-04 H19 keeps the partner merged as it was, and lists the vouchers as they stand now', async () => {
    const { minhAn, songHong } = books.partners;
    await app.prisma.partner.update({
      where: { id: minhAn.id },
      data: { address: 'Số 5 Kim Mã, Hà Nội' },
    });
    const later = await addDraft('2027-01-20');
    const posted = await addDraft('2027-01-15');
    const mergeId = await merge(songHong, minhAn);
    expect((await api.post(posted.id, posted.version + 1)).status).toBe(200);

    const snapshot = await readSnapshot(minhAn, mergeId);

    expect(snapshot.partner).toMatchObject({
      ...refOf(minhAn),
      address: 'Số 5 Kim Mã, Hà Nội',
      status: EPartnerStatus.Active,
      mergedInto: null,
    });
    const { entryNumber } = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: posted.id },
      select: { entryNumber: true },
    });
    expect(entryNumber).not.toBeNull();
    expect(snapshot.vouchers).toEqual([
      expect.objectContaining({ id: posted.id, number: entryNumber, postingDate: '2027-01-15' }),
      expect.objectContaining({ id: later.id, postingDate: '2027-01-20' }),
    ]);
    expect(snapshot.vouchers[0]).toMatchObject({
      voucherType: 'Phiếu kế toán',
      amount: 20_000_000,
      companyName: books.company.name,
    });
    expect(snapshot.unlistedVoucherCount).toBe(0);
    // The same from the page of the partner kept.
    await expect(readSnapshot(songHong, mergeId)).resolves.toEqual(snapshot);
  });

  it('US-04 E26 only counts a voucher deleted since, and one of a company the user does not view', async () => {
    const { minhAn, songHong } = books.partners;
    const deleted = await addDraft();
    const left = await addDraft();
    const mergeId = await merge(songHong, minhAn);
    await app.prisma.journalEntry.delete({ where: { id: deleted.id } });
    const elsewhere = await registerAt(app, await createCompany(app), [CompanyRole.ACCOUNTANT]);

    const here = await readSnapshot(songHong, mergeId);
    const fromElsewhere = await readSnapshot(songHong, mergeId, {
      token: elsewhere.accessToken,
      companyId: elsewhere.companyId,
    });

    expect(here.vouchers.map(({ id }) => id)).toEqual([left.id]);
    expect(here.unlistedVoucherCount).toBe(1);
    expect(fromElsewhere).toMatchObject({
      partner: { id: minhAn.id },
      vouchers: [],
      unlistedVoucherCount: 2,
    });
  });

  it('US-04 R15 masks the numbers of a person in the snapshot (QT-34 a)', async () => {
    const { songHong } = books.partners;
    const person = await app.prisma.partner.create({
      data: {
        code: 'DT00180',
        name: 'Nguyễn Văn An',
        kind: EPartnerKind.Individual,
        isSupplier: true,
        identityNo: '001090012345',
        taxCode: '001090012345',
        createdById: clerk.userId,
        updatedById: clerk.userId,
      },
    });
    const bank = await app.prisma.bank.upsert({
      where: { code: 'VCB' },
      update: {},
      create: { code: 'VCB', name: 'Ngân hàng Ngoại thương', shortName: 'Vietcombank' },
    });
    await app.prisma.partnerBankAccount.create({
      data: {
        partnerId: person.id,
        bankId: bank.id,
        accountNo: '0021000987654',
        accountHolder: 'NGUYEN VAN AN',
      },
    });
    const mergeId = await merge(songHong, person, NOTE);

    const { partner, bankAccounts } = await readSnapshot(songHong, mergeId);

    expect([partner.identityNo, partner.taxCode]).toEqual(
      Array(2).fill(maskPartnerNumber('001090012345')),
    );
    expect(bankAccounts.map(({ accountNo }) => accountNo)).toEqual([
      maskPartnerNumber('0021000987654'),
    ]);
  });

  it('US-04 E25 answers 404 beside the partner, and 403 without View', async () => {
    const { minhAn, songHong } = books.partners;
    const aside = await addSupplier(app, clerk, 'DT00171', 'In Hoa Sen');
    const mergeId = await merge(songHong, minhAn);

    const missing = await Promise.all([
      get(`/partners/${aside.id}/merges/${mergeId}/snapshot`),
      get(`/partners/${songHong.id}/merges/${randomUUID()}/snapshot`),
      get(`/partners/${randomUUID()}/merges`),
    ]);
    // The View cell taken from the role the clerk holds.
    await app.prisma.rolePermission.deleteMany();
    const refused = await Promise.all([
      get(`/partners/${songHong.id}/merges`),
      get(`/partners/${songHong.id}/merges/${mergeId}/snapshot`),
    ]);

    expect(missing.map(({ status }) => status)).toEqual([404, 404, 404]);
    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      Array(2).fill([403, EApiErrorCode.PermissionDenied]),
    );
  });
});
