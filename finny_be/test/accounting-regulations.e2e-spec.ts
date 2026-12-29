import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPermissionAction,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { allow, IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { IReply, uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { UNREAL_DAYS } from './support/days';
import { BLANK_PDF, composePdf } from './support/documents';
import {
  fieldsRejectedSchema,
  mentionsSchema,
  regulationDetailSchema,
  regulationSchema,
} from './support/schemas';
import { versionOf } from './support/versions';

const IP = '203.0.113.140';

describe('FIN-02 UC 4.7: accounting regulations', () => {
  let app: ITestApp;
  let group: IGroup;
  /** Kế toán trưởng at Hoàn Long, holding every FIN-02 cell of the default matrix. */
  let ktt: ISession;

  const body = (overrides: object = {}) => ({
    documentNo: '01/2026/QC-HL',
    issuedOn: '2026-01-02',
    appliesFrom: '2026-01-02',
    topic: 'ACCOUNT',
    content: 'Mở tài khoản chi tiết 64171',
    signedFileId: null,
    ...overrides,
  });
  const add = (session: ISession, overrides: object = {}): Promise<IReply> =>
    app.api.post('/accounting-regulations', { ...session, ip: IP, body: body(overrides) });
  const added = async (session: ISession, overrides: object = {}) =>
    regulationSchema.parse((await add(session, overrides)).data);
  /** Each write is made on the regulation as it is now. */
  const edit = async (id: string, overrides: object): Promise<IReply> =>
    app.api.patch(`/accounting-regulations/${id}`, {
      ...ktt,
      ip: IP,
      body: {
        ...body(overrides),
        expectedUpdatedAt: await versionOf(app, 'accountingRegulation', id),
      },
    });
  const remove = async (id: string): Promise<IReply> => {
    const version = encodeURIComponent(await versionOf(app, 'accountingRegulation', id));
    return app.api.delete(`/accounting-regulations/${id}?expectedUpdatedAt=${version}`, {
      ...ktt,
      ip: IP,
    });
  };
  /** An account whose posting lock was lifted on the strength of the regulation (QT-11 c). */
  const unlockWith = (regulationId: string, code = '136') =>
    app.prisma.account.create({
      data: {
        code,
        name: 'Chênh lệch tỷ giá',
        level: 1,
        type: 'EQUITY',
        unlockRegulationId: regulationId,
      },
    });

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });
  });

  afterAll(() => app.close());

  /** Quy chế bước 2: the file is kept through the upload route of the regulations. */
  const uploadRegulationFile = async (
    fileName: string,
    bytes: Buffer,
    path = '/accounting-regulations/attachments/upload',
  ): Promise<string> => {
    const reply = await uploadFile(app.baseUrl, ktt, path, fileName, bytes);
    return z.object({ storedFileId: z.uuid() }).parse(reply.data).storedFileId;
  };

  it('FIN-13: a file uploaded for a cash source is not taken as the signed file', async () => {
    const fileId = await uploadRegulationFile(
      'xac-nhan.pdf',
      BLANK_PDF,
      '/cash-sources/attachments/upload',
    );

    const reply = await add(ktt, { documentNo: '09/2026/QC-HL', signedFileId: fileId });

    expect(reply.status).toBe(409);
    expect(reply.code).toBe(EApiErrorCode.RegulationFileNotAttachable);
    expect(
      await app.prisma.accountingRegulation.count({ where: { documentNo: '09/2026/QC-HL' } }),
    ).toBe(0);
  });

  it('H02 keeps a regulation with its signed file and logs it', async () => {
    const fileId = await uploadRegulationFile('quy-che.pdf', BLANK_PDF);

    const reply = await add(ktt, { signedFileId: fileId });

    expect(reply.status).toBe(201);
    const regulation = regulationSchema.parse(reply.data);
    expect(regulation).toMatchObject({ documentNo: '01/2026/QC-HL', isMissingFile: false });
    expect(
      await app.prisma.auditLog.count({
        where: {
          action: EAuditAction.Create,
          objectType: EAuditObjectType.AccountingRegulation,
          objectId: regulation.id,
        },
      }),
    ).toBe(1);
  });

  it('E01 the same number is free at another company (kiểm thêm 1)', async () => {
    await added(ktt);
    const atMindra = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.mindra.id,
    });

    expect((await add(atMindra)).status).toBe(201);
  });

  it('E06 two parallel saves of one number keep one (QT-34 a)', async () => {
    const replies = await Promise.all([add(ktt), add(ktt)]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([201, 400]);
    const refused = replies.find((reply) => reply.status === 400);
    expect(fieldsRejectedSchema.parse(refused?.body).fieldErrors).toEqual([
      {
        field: 'documentNo',
        code: EApiErrorCode.RegulationDocumentNoTaken,
        mentions: ['01/2026/QC-HL', group.hoanLong.name],
      },
    ]);
    expect(
      await app.prisma.accountingRegulation.count({ where: { companyId: group.hoanLong.id } }),
    ).toBe(1);
  });

  it('R03, R04 refuses an issue date after today and a start before the issue date', async () => {
    const future = await add(ktt, { issuedOn: '2999-01-01', appliesFrom: '2999-01-01' });
    const early = await add(ktt, { appliesFrom: '2026-01-01' });

    expect(fieldsRejectedSchema.parse(future.body).fieldErrors[0]?.code).toBe(
      EApiErrorCode.RegulationIssuedInFuture,
    );
    expect(fieldsRejectedSchema.parse(early.body).fieldErrors[0]?.code).toBe(
      EApiErrorCode.RegulationAppliesBeforeIssued,
    );
  });

  it('US-02 R57, R58: a date that does not exist, or none, is saved nowhere', async () => {
    const regulation = await added(ktt);
    const wrong = ['issuedOn', 'appliesFrom'].flatMap((field) =>
      [...UNREAL_DAYS, '', null].map((day) => ({ [field]: day })),
    );
    for (const over of wrong) {
      const created = await add(ktt, { documentNo: '09/2026/QC-HL', ...over });
      const edited = await edit(regulation.id, over);
      expect([over, created.status, edited.status]).toEqual([over, 400, 400]);
    }
    const rows = await app.prisma.accountingRegulation.findMany({
      select: { issuedOn: true, appliesFrom: true },
    });
    expect(rows).toEqual([
      { issuedOn: new Date('2026-01-02'), appliesFrom: new Date('2026-01-02') },
    ]);
  });

  it('H54, R10 a regulation an account points at keeps its number but takes a new content', async () => {
    const regulation = await added(ktt);
    await unlockWith(regulation.id);
    const patch = (overrides: object) => edit(regulation.id, overrides);

    const renamed = await patch({ documentNo: '02/2026/QC-HL' });
    const reworded = await patch({ content: 'Nội dung mới' });

    expect(renamed.status).toBe(409);
    expect(mentionsSchema.parse(renamed.body).code).toBe(EApiErrorCode.RegulationFieldLocked);
    expect(reworded.status).toBe(200);
    expect(regulationSchema.parse(reworded.data)).toMatchObject({
      content: 'Nội dung mới',
      isReferenced: true,
    });
  });

  it('H05 a new file keeps the old one listed as replaced, still downloadable', async () => {
    const first = await uploadRegulationFile('ban-1.pdf', composePdf(['(1)']));
    const second = await uploadRegulationFile('ban-2.pdf', composePdf(['(2)']));
    const regulation = await added(ktt, { signedFileId: first });

    await edit(regulation.id, { signedFileId: second });

    const detail = regulationDetailSchema.parse(
      (await app.api.get(`/accounting-regulations/${regulation.id}`, { token: ktt.token })).data,
    );
    expect(detail.signedFile?.id).toBe(second);
    expect(detail.replacedFiles.map((file) => file.id)).toEqual([first]);
    const old = await fetch(
      `${app.baseUrl}/accounting-regulations/${regulation.id}/files/${first}`,
      { headers: { Authorization: `Bearer ${ktt.token}` } },
    );
    expect(old.status).toBe(200);
    expect(await old.text()).toBe(composePdf(['(1)']).toString());
  });

  it('H06, R09 deletes an unreferenced regulation; one an account points at stays (issue #27)', async () => {
    const free = await added(ktt);
    const kept = await added(ktt, { documentNo: '02/2026/QC-HL' });
    await unlockWith(kept.id, '336');
    const account = await unlockWith(kept.id, '136');

    const removed = await remove(free.id);
    const refused = await remove(kept.id);

    expect(removed.status).toBe(204);
    expect(refused.status).toBe(409);
    expect(mentionsSchema.parse(refused.body)).toMatchObject({
      code: EApiErrorCode.RegulationReferencedByAccount,
      // E54: the first of the two, and how many others.
      mentions: ['02/2026/QC-HL', account.code, '1'],
    });
    expect(await app.prisma.accountingRegulation.count()).toBe(1);
  });

  it('R11 someone with View only sees the list and cannot write', async () => {
    await allow(app, CompanyRole.MANAGER, [[EAuditModule.Fin02, EPermissionAction.View]]);
    const viewer = await openSession(app, group.people.salesHead.email, {
      ip: IP,
      companyId: group.hoanLong.id,
    });

    expect((await app.api.get('/accounting-regulations', { token: viewer.token })).status).toBe(
      200,
    );
    expect((await add(viewer)).status).toBe(403);
  });

  it('R13 a regulation of another company is not found', async () => {
    const atMindra = await openSession(app, group.people.chiefAccountant.email, {
      ip: IP,
      companyId: group.mindra.id,
    });
    const theirs = await added(atMindra);

    const edited = await edit(theirs.id, { content: 'Sửa trộm' });
    const removal = await remove(theirs.id);

    expect([edited.status, removal.status]).toEqual([404, 404]);
  });
});
