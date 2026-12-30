import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EFileRecordKind,
  EJournalAttachmentPurpose,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPermissionAction,
  ERecordFileCategory,
  EStoredFilePurpose,
  IPartnerAttachment,
  IUploadedPartnerFile,
} from '@finny/shared';
import { CompanyRole, Partner } from '@prisma/client';
import { FileStorageService } from '../src/storage/file-storage.service';
import { NEVER_ATTACHED_FILE_WHERE } from '../src/storage/unattached-file';
import { createCompany, grantRole, registerAt } from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF, composePdf } from './support/documents';
import {
  addJournalCatalogues,
  addSupplier,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  openJournalBooks,
  registerClerk,
} from './support/journal-books';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { mergeThroughSuggestion } from './support/merge';
import { allowPartnerDirectory } from './support/partners';
import {
  createPartnerMergeSuggestionResultSchema,
  fileRecordsSchema,
  mentionsSchema,
  partnerAttachmentSchema,
  partnerHistoryPageSchema,
  uploadedPartnerFileSchema,
} from './support/schemas';

const { View, Create, Update, Delete, Post } = EPermissionAction;
const { PartnerAttachment, StoredFile } = EAuditObjectType;

/** Another file than `BLANK_PDF`. */
const CONTRACT_PDF = composePdf(['<< /Title (Hop dong khung) >>']);

const NOTHING_SAID = { category: null, note: null };

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

describe('FIN-21 UC-05 to UC-07: the files of a partner', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  /** Holds every cell of FIN-03, and those of FIN-13 that write an entry. */
  let clerk: IClerk;
  /** Views the directory, and no entry. */
  let viewer: IClerk;
  let minhAn: Partner;

  const as = ({ token, companyId }: IClerk) => ({ token, companyId });

  const upload = (fileName: string, bytes: Buffer, by = clerk): Promise<IReply> =>
    uploadFile(app.baseUrl, as(by), '/partners/attachments/upload', fileName, bytes);

  const uploaded = async (
    fileName: string,
    bytes: Buffer,
    by = clerk,
  ): Promise<IUploadedPartnerFile> => {
    const reply = await upload(fileName, bytes, by);
    expect(reply.status).toBe(201);
    return uploadedPartnerFileSchema.parse(reply.data);
  };

  const attach = (partner: Pick<Partner, 'id'>, body: object, by = clerk): Promise<IReply> =>
    app.api.post(`/partners/${partner.id}/attachments`, {
      ...as(by),
      body: { existingFileId: null, ...NOTHING_SAID, ...body },
    });

  const attached = async (
    partner: Pick<Partner, 'id'>,
    body: object,
  ): Promise<IPartnerAttachment> => {
    const reply = await attach(partner, body);
    expect(reply.status).toBe(201);
    return partnerAttachmentSchema.parse(reply.data);
  };

  /** A file chosen and sent as the page does. */
  const addFile = async (
    partner: Pick<Partner, 'id'>,
    fileName: string,
    bytes: Buffer,
    said: object = {},
  ): Promise<IPartnerAttachment> => {
    const { storedFileId } = await uploaded(fileName, bytes);
    return attached(partner, { storedFileId, ...said });
  };

  const pathOf = (partner: Pick<Partner, 'id'>, file: Pick<IPartnerAttachment, 'id'>): string =>
    `/partners/${partner.id}/attachments/${file.id}`;

  const filesOf = async (
    partner: Pick<Partner, 'id'>,
    by = viewer,
  ): Promise<IPartnerAttachment[]> => {
    const reply = await app.api.get(`/partners/${partner.id}/attachments`, as(by));
    expect(reply.status).toBe(200);
    return partnerAttachmentSchema.array().parse(reply.data);
  };

  const recordsOf = async (partner: Partner, file: IPartnerAttachment, by = clerk) =>
    fileRecordsSchema.parse((await app.api.get(`${pathOf(partner, file)}/records`, as(by))).data);

  const linesAbout = (objectType: EAuditObjectType) =>
    app.prisma.auditLog.findMany({
      where: { objectType },
      orderBy: { seq: 'asc' },
      select: { action: true, objectId: true, before: true, after: true, traceId: true },
    });

  /** An entry of the books that holds a file of these bytes. */
  const addEntryWithFile = async (bytes: Buffer): Promise<{ id: string; fileId: string }> => {
    const kept = await uploadFile(
      app.baseUrl,
      as(clerk),
      '/journal-entries/attachments/upload',
      'HD-0001234.pdf',
      bytes,
    );
    expect(kept.status).toBe(201);
    const { storedFileId } = kept.data as { storedFileId: string };
    const reply = await journalApi(app.api, clerk).create({
      ...entryOf(books, consultingLines(books), {
        attachments: [
          {
            storedFileId,
            purpose: EJournalAttachmentPurpose.Evidence,
            fileCategory: null,
            note: null,
          },
        ],
      }),
      post: false,
    });
    expect(reply.status).toBe(201);
    return { id: savedJournalEntrySchema.parse(reply.data).entry.id, fileId: storedFileId };
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    ({ minhAn } = books.partners);
    await allowPartnerDirectory(app);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
    ]);
    viewer = await registerClerk(app, books.company, CompanyRole.MANAGER, []);
  });

  afterEach(async () => {
    const storage = app.get(FileStorageService);
    const files = await app.prisma.storedFile.findMany({ select: { storageKey: true } });
    await Promise.all(files.map(({ storageKey }) => storage.remove(storageKey)));
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('attaching (UC-05)', () => {
    it('keeps the file for every company, with what is said of it, and logs both', async () => {
      const { storedFileId, duplicateOf } = await uploaded('GiayPhepKD-MinhAn.pdf', BLANK_PDF);

      const file = await attached(minhAn, {
        storedFileId,
        category: ERecordFileCategory.BusinessLicense,
        note: '  Bản sao y  ',
      });

      expect(duplicateOf).toBeNull();
      expect(file).toMatchObject({
        fileName: 'GiayPhepKD-MinhAn.pdf',
        sizeBytes: BLANK_PDF.length,
        category: ERecordFileCategory.BusinessLicense,
        note: 'Bản sao y',
        uploadedBy: { id: clerk.userId },
        recordCount: 1,
      });
      expect(await filesOf(minhAn)).toEqual([file]);
      await expect(
        app.prisma.storedFile.findUniqueOrThrow({
          where: { id: storedFileId },
          select: { companyId: true, purpose: true, uploadedById: true },
        }),
      ).resolves.toEqual({
        companyId: null,
        purpose: EStoredFilePurpose.PartnerDocument,
        uploadedById: clerk.userId,
      });
      const [fileLine] = await linesAbout(StoredFile);
      const [linkLine] = await linesAbout(PartnerAttachment);
      expect(fileLine).toMatchObject({
        action: EAuditAction.Create,
        objectId: storedFileId,
        after: { fileName: 'GiayPhepKD-MinhAn.pdf', companyId: null },
      });
      expect(linkLine).toMatchObject({
        action: EAuditAction.Create,
        objectId: file.id,
        traceId: fileLine?.traceId,
        after: {
          partnerId: minhAn.id,
          storedFileId,
          category: ERecordFileCategory.BusinessLicense,
          note: 'Bản sao y',
        },
      });
    });

    it('is for the Update cell, seeing for the View cell', async () => {
      const file = await addFile(minhAn, 'hop-dong.pdf', BLANK_PDF);
      const description = { ...NOTHING_SAID, expectedUpdatedAt: file.updatedAt };

      const replies = [
        await upload('khac.pdf', CONTRACT_PDF, viewer),
        await attach(minhAn, { storedFileId: randomUUID() }, viewer),
        await app.api.put(pathOf(minhAn, file), { ...as(viewer), body: description }),
        await app.api.delete(pathOf(minhAn, file), as(viewer)),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual(
        replies.map(() => [403, EApiErrorCode.PermissionDenied]),
      );
      expect(await filesOf(minhAn, viewer)).toHaveLength(1);
      // Refused before the file is kept anywhere.
      expect(await app.prisma.storedFile.count()).toBe(1);
    });

    it('answers "Tải lên" sent again as the first time, and takes nobody else’s upload', async () => {
      const { storedFileId } = await uploaded('hop-dong.pdf', BLANK_PDF);
      const first = await attached(minhAn, { storedFileId });
      const again = await attach(minhAn, { storedFileId });
      const otherwise = await attach(minhAn, { storedFileId, note: 'Bản khác' });

      const colleague = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, []);
      const theirs = await uploaded('cua-nguoi-khac.pdf', CONTRACT_PDF, colleague);
      const refused = await attach(minhAn, { storedFileId: theirs.storedFileId });

      expect(again.status).toBe(201);
      expect(partnerAttachmentSchema.parse(again.data)).toEqual(first);
      expect(otherwise.code).toBe(EApiErrorCode.PartnerFileAlreadyAttached);
      expect(refused.status).toBe(409);
      expect(refused.code).toBe(EApiErrorCode.PartnerFileNotAttachable);
      expect(await linesAbout(PartnerAttachment)).toHaveLength(1);
    });

    it('puts an upload on one partner only, whichever of two sent at once comes first', async () => {
      const { songHong } = books.partners;

      for (let round = 0; round < ROUNDS; round += 1) {
        const { storedFileId } = await uploaded(`hop-dong-${round}.pdf`, CONTRACT_PDF);
        const replies = await Promise.all([
          attach(minhAn, { storedFileId }),
          attach(songHong, { storedFileId }),
        ]);

        expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
        expect(replies.find(({ status }) => status === 409)?.code).toBe(
          EApiErrorCode.PartnerFileNotAttachable,
        );
        await expect(app.prisma.partnerAttachment.count({ where: { storedFileId } })).resolves.toBe(
          1,
        );
      }
    });

    it('attaches a file once for a press sent twice at the same moment, with one line of the log', async () => {
      for (let round = 0; round < ROUNDS; round += 1) {
        const { storedFileId } = await uploaded(`hop-dong-${round}.pdf`, CONTRACT_PDF);
        const replies = await Promise.all([
          attach(minhAn, { storedFileId }),
          attach(minhAn, { storedFileId }),
        ]);

        expect(replies.map(({ status }) => status)).toEqual([201, 201]);
        const ids = replies.map(({ data }) => partnerAttachmentSchema.parse(data).id);
        expect(new Set(ids).size).toBe(1);
      }
      expect(await linesAbout(PartnerAttachment)).toHaveLength(ROUNDS);
    });

    it('loses no file attached while the partner is merged: the partner kept has it, or it is refused', async () => {
      for (let round = 0; round < ROUNDS; round += 1) {
        const kept = await addSupplier(app, clerk, `DT0050${round}`, `Công ty Giữ Lại ${round}`);
        const merged = await addSupplier(app, clerk, `DT0060${round}`, `Công ty Bị Gộp ${round}`);
        const { storedFileId } = await uploaded(`hop-dong-${round}.pdf`, CONTRACT_PDF);
        const suggested = await app.api.post('/partner-merge-suggestions', {
          ...as(clerk),
          body: { firstPartnerId: merged.id, secondPartnerId: kept.id },
        });
        const { id } = createPartnerMergeSuggestionResultSchema.parse(suggested.data).suggestion;

        const [reply, merge] = await Promise.all([
          attach(merged, { storedFileId }),
          app.api.post(`/partner-merge-suggestions/${id}/confirm`, {
            ...as(clerk),
            body: { keepPartnerId: kept.id, typedCode: merged.code },
          }),
        ]);

        expect(merge.status).toBe(200);
        const holders = await app.prisma.partnerAttachment.findMany({
          where: { storedFileId },
          select: { partnerId: true },
        });
        if (reply.status === 201) {
          expect(new Set(holders.map(({ partnerId }) => partnerId))).toEqual(
            new Set([kept.id, merged.id]),
          );
        } else {
          expect([reply.status, reply.code]).toEqual([409, EApiErrorCode.PartnerMerged]);
          expect(holders).toEqual([]);
        }
      }
    });

    it('refuses a kind of record that is not listed, and a note too long', async () => {
      const { storedFileId } = await uploaded('hop-dong.pdf', BLANK_PDF);

      expect((await attach(minhAn, { storedFileId, category: 'HOP_DONG' })).status).toBe(400);
      expect((await attach(minhAn, { storedFileId, note: 'a'.repeat(1001) })).status).toBe(400);
      expect(await filesOf(minhAn)).toEqual([]);
    });
  });

  describe('a file of the same content kept already (UC-05 A2)', () => {
    it('is told with the records the caller may view, then shared once used again', async () => {
      const entry = await addEntryWithFile(CONTRACT_PDF);

      const copy = await uploaded('ban-sao.pdf', CONTRACT_PDF);
      expect(copy.duplicateOf).toMatchObject({
        storedFileId: entry.fileId,
        fileName: 'HD-0001234.pdf',
        records: [
          {
            kind: EFileRecordKind.JournalEntry,
            id: entry.id,
            number: null,
            postingDate: '2027-01-12',
          },
        ],
      });

      const file = await attached(minhAn, {
        storedFileId: copy.storedFileId,
        existingFileId: entry.fileId,
      });
      expect(file).toMatchObject({ fileName: 'HD-0001234.pdf', recordCount: 2 });
      // The entry keeps its file, now of no company; the copy goes with the night job.
      await expect(
        app.prisma.storedFile.findUniqueOrThrow({
          where: { id: entry.fileId },
          select: { companyId: true, _count: { select: { journalEntryAttachments: true } } },
        }),
      ).resolves.toEqual({ companyId: null, _count: { journalEntryAttachments: 1 } });
      expect(
        await app.prisma.storedFile.findMany({
          where: NEVER_ATTACHED_FILE_WHERE,
          select: { id: true },
        }),
      ).toEqual([{ id: copy.storedFileId }]);
      expect(await linesAbout(StoredFile)).toMatchObject([
        {
          action: EAuditAction.Update,
          objectId: entry.fileId,
          before: { companyId: books.company.id },
          after: { companyId: null },
        },
      ]);

      // Step 4 of UC-06: all counted, those of a module the caller does not view without a name.
      expect(await recordsOf(minhAn, file)).toEqual({
        records: [
          { kind: EFileRecordKind.Partner, id: minhAn.id, code: minhAn.code, name: minhAn.name },
          {
            kind: EFileRecordKind.JournalEntry,
            id: entry.id,
            number: null,
            postingDate: '2027-01-12',
            companyName: books.company.shortName ?? books.company.name,
          },
        ],
        hiddenCount: 0,
      });
      const seenByViewer = await recordsOf(minhAn, file, viewer);
      expect(seenByViewer.records.map(({ kind }) => kind)).toEqual([EFileRecordKind.Partner]);
      expect(seenByViewer.hiddenCount).toBe(1);
    });

    it('is attached once to a partner (E5), and only for a copy of it', async () => {
      const { songHong } = books.partners;
      const licence = await uploaded('giay-phep.pdf', BLANK_PDF);
      await attached(songHong, { storedFileId: licence.storedFileId });
      const copy = await uploaded('giay-phep-2.pdf', BLANK_PDF);
      const other = await uploaded('hop-dong.pdf', CONTRACT_PDF);

      const twice = await attach(songHong, {
        storedFileId: copy.storedFileId,
        existingFileId: licence.storedFileId,
      });
      // The upload proves what the caller holds: this one is another content.
      const unproven = await attach(minhAn, {
        storedFileId: other.storedFileId,
        existingFileId: licence.storedFileId,
      });

      expect(copy.duplicateOf?.records).toEqual([
        {
          kind: EFileRecordKind.Partner,
          id: songHong.id,
          code: songHong.code,
          name: songHong.name,
        },
      ]);
      expect(twice.code).toBe(EApiErrorCode.PartnerFileAlreadyAttached);
      expect(unproven.code).toBe(EApiErrorCode.PartnerFileNotAttachable);
      // "Vẫn tải lên" keeps the copy as a file of its own.
      expect((await attached(songHong, { storedFileId: copy.storedFileId })).fileName).toBe(
        'giay-phep-2.pdf',
      );
    });

    it('is not looked for at a company where the caller holds no role', async () => {
      const entry = await addEntryWithFile(CONTRACT_PDF);
      const mindra = await createCompany(app, { code: 'MDR', name: 'Mindra' });
      const elsewhere = await registerAt(app, mindra, [CompanyRole.ACCOUNTANT]);
      const accountant = {
        token: elsewhere.accessToken,
        userId: elsewhere.user.id,
        companyId: mindra.id,
      };

      const before = await uploaded('ban-sao.pdf', CONTRACT_PDF, accountant);
      const refused = await attach(
        minhAn,
        { storedFileId: before.storedFileId, existingFileId: entry.fileId },
        accountant,
      );
      await grantRole(app, accountant.userId, books.company.id, CompanyRole.REPORT_VIEWER);
      const after = await uploaded('ban-sao.pdf', CONTRACT_PDF, accountant);

      expect(before.duplicateOf).toBeNull();
      expect(refused.code).toBe(EApiErrorCode.PartnerFileNotAttachable);
      // Known now, but the entry stays unnamed: a report viewer has no FIN-13 cell here.
      expect(after.duplicateOf).toMatchObject({ storedFileId: entry.fileId, records: [] });
    });
  });

  describe('opening (UC-06)', () => {
    it('serves the bytes under their name, as what they are, and logs nothing', async () => {
      const pdf = await addFile(minhAn, 'Hợp đồng khung.pdf', BLANK_PDF);
      const page = await addFile(minhAn, 'trang.pdf', Buffer.from('<script>alert(1)</script>'));
      const lineCount = await app.prisma.auditLog.count();

      const open = (file: IPartnerAttachment) =>
        fetch(`${app.baseUrl}${pathOf(minhAn, file)}/file`, {
          headers: { Authorization: `Bearer ${viewer.token}` },
        });
      const shown = await open(pdf);
      const saved = await open(page);

      expect(shown.status).toBe(200);
      expect(shown.headers.get('content-type')).toBe('application/pdf');
      expect(shown.headers.get('content-disposition')).toBe(
        `inline; filename*=UTF-8''${encodeURIComponent('Hợp đồng khung.pdf')}`,
      );
      expect(Buffer.from(await shown.arrayBuffer()).equals(BLANK_PDF)).toBe(true);
      // Its name says a PDF, its bytes do not: never a type a browser shows as a page.
      expect(saved.headers.get('content-type')).toBe('application/octet-stream');
      expect(await app.prisma.auditLog.count()).toBe(lineCount);
    });

    it('finds no file through another partner', async () => {
      const file = await addFile(minhAn, 'hop-dong.pdf', BLANK_PDF);
      const { songHong } = books.partners;

      const replies = [
        await app.api.get(`${pathOf(songHong, file)}/file`, as(clerk)),
        await app.api.get(`${pathOf(songHong, file)}/records`, as(clerk)),
        await app.api.delete(pathOf(songHong, file), as(clerk)),
      ];

      expect(replies.map(({ status }) => status)).toEqual([404, 404, 404]);
      expect(await filesOf(minhAn)).toHaveLength(1);
    });
  });

  describe('editing and taking off (UC-05 A3, UC-07)', () => {
    const edit = (file: IPartnerAttachment, body: object, by = clerk): Promise<IReply> =>
      app.api.put(pathOf(minhAn, file), {
        ...as(by),
        body: { ...NOTHING_SAID, expectedUpdatedAt: file.updatedAt, ...body },
      });

    it('saves what is said of the file, unless somebody did since it was read', async () => {
      const file = await addFile(minhAn, 'hop-dong.pdf', BLANK_PDF);
      const colleague = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, []);

      const said = { category: ERecordFileCategory.Contract, note: 'Hợp đồng khung 2027' };
      const saved = await edit(file, said);
      const again = await edit(file, said);
      const stale = await edit(file, { note: 'Bản khác' }, colleague);

      expect(saved.status).toBe(200);
      expect(partnerAttachmentSchema.parse(saved.data)).toMatchObject({ id: file.id, ...said });
      expect(again.status).toBe(200);
      expect(stale.status).toBe(409);
      expect(mentionsSchema.parse(stale.body)).toMatchObject({
        code: EApiErrorCode.RecordChanged,
        mentions: expect.arrayContaining([PartnerAttachment, 'hop-dong.pdf']) as string[],
      });
      const [, editLine, ...more] = await linesAbout(PartnerAttachment);
      expect(editLine).toMatchObject({
        action: EAuditAction.Update,
        before: { partnerId: minhAn.id, category: null, note: null },
        after: { partnerId: minhAn.id, ...said },
      });
      expect(more).toEqual([]);
    });

    it('takes the file off for good and keeps it in the store, once however often it is sent', async () => {
      const file = await addFile(minhAn, 'hop-dong.pdf', BLANK_PDF);
      const colleague = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, []);

      const first = await app.api.delete(pathOf(minhAn, file), as(clerk));
      const again = await app.api.delete(pathOf(minhAn, file), as(clerk));
      const theirs = await app.api.delete(pathOf(minhAn, file), as(colleague));
      const late = await edit(file, { note: 'Muộn' }, colleague);

      expect([first.status, again.status]).toEqual([204, 204]);
      expect(theirs.code).toBe(EApiErrorCode.RecordRemoved);
      expect(late.code).toBe(EApiErrorCode.RecordRemoved);
      expect(await filesOf(minhAn)).toEqual([]);
      // A document once: the night job leaves it.
      expect(await app.prisma.storedFile.count()).toBe(1);
      expect(await app.prisma.storedFile.count({ where: NEVER_ATTACHED_FILE_WHERE })).toBe(0);
    });

    it('is in "Lịch sử thay đổi" of the partner, the file taken off since among it', async () => {
      const file = await addFile(minhAn, 'hop-dong.pdf', BLANK_PDF);
      await edit(file, { category: ERecordFileCategory.Contract });
      await app.api.delete(pathOf(minhAn, file), as(clerk));

      const reply = await app.api.get(`/partners/${minhAn.id}/history`, as(viewer));
      const rows = partnerHistoryPageSchema.parse(reply.body).data;

      expect(rows.map(({ act, subject, subjectName }) => [act, subject, subjectName])).toEqual(
        [
          EPartnerHistoryAct.DetachFile,
          EPartnerHistoryAct.UpdateFile,
          EPartnerHistoryAct.AttachFile,
        ].map((act) => [act, EPartnerHistorySubject.Attachment, 'hop-dong.pdf']),
      );
      expect(rows[1]?.changes).toEqual([
        {
          field: EPartnerHistoryField.FileCategory,
          before: null,
          after: ERecordFileCategory.Contract,
        },
      ]);
    });
  });

  describe('a merge and a deletion', () => {
    it('gives the files to the partner kept too, as they were attached, and then only reads', async () => {
      const { songHong } = books.partners;
      const licence = await uploaded('giay-phep.pdf', BLANK_PDF);
      const contract = await addFile(minhAn, 'hop-dong.pdf', CONTRACT_PDF, {
        category: ERecordFileCategory.Contract,
        note: 'Bản gốc',
      });
      await attached(minhAn, { storedFileId: licence.storedFileId });
      const copy = await uploaded('giay-phep.pdf', BLANK_PDF);
      await attached(songHong, {
        storedFileId: copy.storedFileId,
        existingFileId: licence.storedFileId,
      });
      const attachedAt = await app.prisma.partnerAttachment.findUniqueOrThrow({
        where: { id: contract.id },
        select: { attachedAt: true, attachedById: true },
      });

      await mergeThroughSuggestion(app, songHong, minhAn);

      const kept = await filesOf(songHong);
      expect(kept.map(({ fileName }) => fileName).sort()).toEqual([
        'giay-phep.pdf',
        'hop-dong.pdf',
      ]);
      const brought = kept.find(({ fileName }) => fileName === 'hop-dong.pdf');
      expect(brought).toMatchObject({
        category: ERecordFileCategory.Contract,
        note: 'Bản gốc',
        uploadedAt: contract.uploadedAt,
        uploadedBy: contract.uploadedBy,
        recordCount: 2,
      });
      await expect(
        app.prisma.partnerAttachment.findUniqueOrThrow({
          where: { id: brought?.id },
          select: { attachedAt: true, attachedById: true },
        }),
      ).resolves.toEqual(attachedAt);

      // The partner merged keeps its own, and takes no change (MSG-CHUNG-05).
      expect(await filesOf(minhAn)).toHaveLength(2);
      const more = await uploaded('them.pdf', composePdf(['<< /Title (Them) >>']));
      const replies = [
        await attach(minhAn, { storedFileId: more.storedFileId }),
        await app.api.put(pathOf(minhAn, contract), {
          ...as(clerk),
          body: { ...NOTHING_SAID, expectedUpdatedAt: contract.updatedAt },
        }),
        await app.api.delete(pathOf(minhAn, contract), as(clerk)),
      ];
      for (const reply of replies) {
        expect(reply.status).toBe(409);
        expect(mentionsSchema.parse(reply.body)).toMatchObject({
          code: EApiErrorCode.PartnerMerged,
          mentions: [minhAn.code, songHong.code],
        });
      }
    });

    it('drops the links of a partner deleted, a line each, and keeps the files', async () => {
      const contract = await addFile(minhAn, 'hop-dong.pdf', CONTRACT_PDF);
      const licence = await addFile(minhAn, 'giay-phep.pdf', BLANK_PDF);

      expect((await app.api.delete(`/partners/${minhAn.id}`, as(clerk))).status).toBe(204);

      const removals = (await linesAbout(PartnerAttachment)).filter(
        ({ action }) => action === EAuditAction.Delete,
      );
      const [deletion] = (await linesAbout(EAuditObjectType.Partner)).filter(
        ({ action }) => action === EAuditAction.Delete,
      );
      expect(removals.map(({ objectId }) => objectId)).toEqual([contract.id, licence.id]);
      expect(new Set(removals.map(({ traceId }) => traceId))).toEqual(new Set([deletion?.traceId]));
      expect(await app.prisma.partnerAttachment.count()).toBe(0);
      expect(await app.prisma.storedFile.count()).toBe(2);
    });
  });
});
