import {
  BANK_DOCUMENT_MAX_BYTES,
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECompanyStatus,
  EEmployeeWarning,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  FOREIGN_BANK_CODE,
} from '@finny/shared';
import { EmployeeStatus } from '@prisma/client';
import { z } from 'zod';
import { PiiCipherService } from '../src/common/crypto/pii-cipher.service';
import { PiiHashService } from '../src/common/crypto/pii-hash.service';
import {
  createEmployee,
  IGroup,
  ISession,
  openSession,
  PASSWORD,
  register,
  setUpGroup,
  SETUP_SAMPLE,
} from './support/actors';
import { uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { BLANK_PDF, OPEN_PASSWORD_PDF, OWNER_PASSWORD_PDF, PIXEL_PNG } from './support/documents';
import {
  composeRequestBody,
  PDF,
  recordIdOf,
  sendRequestAs,
  storeDocument,
  submitOwnRequest,
} from './support/payroll-requests';
import { answerOf, PROFILE_ONLY, resign } from './support/resigned';
import { fieldsRejectedSchema } from './support/schemas';

const { people } = SETUP_SAMPLE;

const rowSchema = z.strictObject({
  id: z.string(),
  kind: z.enum(EPayrollRequestKind),
  submittedAt: z.iso.datetime(),
  submittedBy: z.string(),
  newBank: z.strictObject({ id: z.string(), code: z.string(), name: z.string() }).nullable(),
  newAccountNo: z.string().nullable(),
  status: z.enum(EPayrollRequestStatus),
  decidedBy: z.string().nullable(),
  decidedAt: z.iso.datetime().nullable(),
  rejectReason: z.string().nullable(),
  documentName: z.string().nullable(),
  canOpenDocument: z.boolean(),
  isMissingFile: z.boolean(),
});

/**
 * FIN-01 UC 4.8 after TASK-1353, over HTTP: an employee sends and withdraws the payroll account
 * requests of the records linked to their own account, on "Hồ sơ của tôi", without a cell and
 * whatever company the session works in (QT-44.2 a, i); nobody does it for someone else.
 */
describe('My payroll account requests (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let qcRecordId: string;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    qcRecordId = await recordIdOf(app, group.mindra.id, people.qcHead.employeeCode);
  });

  afterAll(() => app.close());

  const asQc = (): Promise<ISession> => openSession(app, people.qcHead.email);
  const rejections = (objectId?: string): Promise<number> =>
    app.prisma.auditLog.count({
      where: { action: EAuditAction.Rejected, ...(objectId ? { objectId } : {}) },
    });
  /** Lines of something looked at: a dialog or a document opened. */
  const lookups = (): Promise<number> =>
    app.prisma.auditLog.count({ where: { action: EAuditAction.Reveal } });
  const requestsOf = (employeeId: string): Promise<number> =>
    app.prisma.payrollAccountRequest.count({ where: { employeeId } });
  const upload = (session: ISession, name: string, bytes: Buffer) =>
    uploadFile(app.baseUrl, { token: session.token }, '/me/payroll-documents', name, bytes);

  /** Gives a record a payroll account in use, as an approved request leaves it. */
  const giveAccount = async (employeeId: string, accountNo: string): Promise<void> => {
    await app.prisma.employee.update({
      where: { id: employeeId },
      data: {
        bankId: (await app.prisma.bank.findFirstOrThrow({ select: { id: true } })).id,
        bankAccountNo: app.get(PiiCipherService).encrypt(accountNo),
        bankAccountNoHash: app.get(PiiHashService).hashOrNull(accountNo),
        bankAccountHolder: 'NGUYEN VAN B',
      },
    });
  };

  describe('the bank document (Đ2h)', () => {
    it('keeps a PDF and a PNG of exactly 20 MB, answering as every upload route (H52, E49)', async () => {
      const qc = await asQc();

      const pdf = await upload(qc, 'Giay-xac-nhan-TK.pdf', PDF);
      const png = await upload(
        qc,
        'anh.png',
        Buffer.concat([PIXEL_PNG, Buffer.alloc(BANK_DOCUMENT_MAX_BYTES - PIXEL_PNG.length)]),
      );

      expect(pdf.status).toBe(201);
      expect(pdf.data).toMatchObject({
        fileName: 'Giay-xac-nhan-TK.pdf',
        byteSize: PDF.length,
        duplicateOf: null,
      });
      expect(png.status).toBe(201);
    });

    it('refuses a file over 20 MB with the code the form names the file with (R48)', async () => {
      const refused = await upload(
        await asQc(),
        'lon.pdf',
        Buffer.concat([PDF, Buffer.alloc(21 * 1024 * 1024)]),
      );

      expect(refused.status).toBe(413);
      expect(refused.code).toBe(EApiErrorCode.UploadFileTooLarge);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('refuses a .docx by its name, and a file renamed to .pdf by its content (R49, R50)', async () => {
      const qc = await asQc();

      const byName = await upload(qc, 'giay-to.docx', PDF);
      const byContent = await upload(qc, 'giay-to.pdf', Buffer.from('PK\u0003\u0004 docx'));

      expect(fieldsRejectedSchema.parse(byName.body).fieldErrors).toEqual([
        { field: 'file', code: EApiErrorCode.BankDocumentTypeInvalid, mentions: [] },
      ]);
      expect(fieldsRejectedSchema.parse(byContent.body).fieldErrors).toEqual([
        { field: 'file', code: EApiErrorCode.BankDocumentInvalid, mentions: [] },
      ]);
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('refuses a PDF that asks for a password, one cut short and a broken photo, and keeps no file (TASK-1492, R132, R133)', async () => {
      const qc = await asQc();

      for (const [name, bytes] of [
        ['mat-khau-mo.pdf', OPEN_PASSWORD_PDF],
        ['cut.pdf', BLANK_PDF.subarray(0, BLANK_PDF.length - 8)],
        ['anh.png', PIXEL_PNG.subarray(0, PIXEL_PNG.length - 12)],
      ] as const) {
        const refused = await upload(qc, name, bytes);
        expect(fieldsRejectedSchema.parse(refused.body).fieldErrors).toEqual([
          { field: 'file', code: EApiErrorCode.BankDocumentInvalid, mentions: [] },
        ]);
      }
      expect(await app.prisma.storedFile.count()).toBe(0);
    });

    it('takes a PDF that opens and only asks for a password to be changed (TASK-1492, E134)', async () => {
      const kept = await upload(await asQc(), 'Giay-xac-nhan-TK.pdf', OWNER_PASSWORD_PDF);

      expect(kept.status).toBe(201);
    });

    it('refuses someone no employee record is linked to, and keeps no file (R65)', async () => {
      const stranger = await register(app);
      const session = { token: stranger.accessToken, companyId: '', userId: stranger.user.id };

      const refused = await upload(session, 'giay-to.pdf', PDF);
      const sent = await submitOwnRequest(app, session, qcRecordId);

      expect(refused.status).toBe(403);
      expect(sent.status).toBe(404);
      expect(await app.prisma.storedFile.count({ where: { attachedAt: { not: null } } })).toBe(0);
      expect(await requestsOf(qcRecordId)).toBe(0);
    });
  });

  describe('sending (steps 1, 2; Đ2a to Đ2h)', () => {
    it('lets the owner send for their own record, whatever company they work in, and logs it (H52, H59)', async () => {
      const qc = await asQc();

      const reply = await submitOwnRequest(app, qc, qcRecordId);

      expect(reply.status).toBe(201);
      expect(reply.data).toMatchObject({ request: { kind: EPayrollRequestKind.Add } });
      const record = await app.prisma.employee.findUniqueOrThrow({
        where: { id: qcRecordId },
        select: { bankAccountNo: true },
      });
      expect(record.bankAccountNo).toBeNull();
      expect(
        await app.prisma.auditLog.count({
          where: {
            action: EAuditAction.Create,
            objectType: EAuditObjectType.PayrollAccountRequest,
            companyId: group.mindra.id,
            actorId: qc.userId,
          },
        }),
      ).toBe(1);
    });

    it('sends for a record at a company the session does not work in (H59)', async () => {
      await createEmployee(app, group.people.hrHead.id, group.mindra.id);
      const hr = await openSession(app, people.hrHead.email, { companyId: group.hoanLong.id });
      const own = await app.prisma.employee.findFirstOrThrow({
        where: { companyId: group.mindra.id, userId: hr.userId },
        select: { id: true },
      });

      const reply = await submitOwnRequest(app, hr, own.id);

      expect(reply.status).toBe(201);
      expect(await requestsOf(own.id)).toBe(1);
    });

    it('checks first without writing, so the password is asked for last (step 2)', async () => {
      const qc = await asQc();
      const body = await composeRequestBody(app, qc, qcRecordId);

      const checked = await app.api.post('/me/payroll-requests/checks', { token: qc.token, body });
      const broken = await app.api.post('/me/payroll-requests/checks', {
        token: qc.token,
        body: { ...body, accountNo: ' - ', reason: ' ' },
      });

      expect(checked.status).toBe(204);
      expect(await requestsOf(qcRecordId)).toBe(0);
      expect(
        fieldsRejectedSchema
          .parse(broken.body)
          .fieldErrors.map(({ field, code }) => `${field}:${code}`),
      ).toEqual(['accountNo:FIELD_REQUIRED', 'reason:FIELD_REQUIRED']);
      // The document is still free to go with the request itself.
      expect(
        (
          await app.api.post('/me/payroll-requests', {
            token: qc.token,
            confirmPassword: PASSWORD,
            body,
          })
        ).status,
      ).toBe(201);
    });

    it('refuses a kind that does not fit the record: nothing to add to, nothing to change or remove (step 1, H1a, H1b)', async () => {
      const qc = await asQc();
      const sendKind = async (kind: EPayrollRequestKind) =>
        fieldsRejectedSchema
          .parse(
            (
              await app.api.post('/me/payroll-requests/checks', {
                token: qc.token,
                body: await composeRequestBody(app, qc, qcRecordId, { kind }),
              })
            ).body,
          )
          .fieldErrors.map(({ field, code }) => `${field}:${code}`);
      const mismatch = ['kind:PAYROLL_REQUEST_KIND_MISMATCH'];

      // NV012 has no payroll account yet: only "Đề nghị nhập" fits.
      expect(await sendKind(EPayrollRequestKind.Change)).toEqual(mismatch);
      expect(await sendKind(EPayrollRequestKind.Remove)).toEqual(mismatch);
      await giveAccount(qcRecordId, '0011009876543');
      expect(await sendKind(EPayrollRequestKind.Add)).toEqual(mismatch);
      expect(await requestsOf(qcRecordId)).toBe(0);
    });

    it('lets the owner of a record with an account ask to change it, then to remove it (H52, H54)', async () => {
      const qc = await asQc();
      const confirmer = await openSession(app, people.hrHead.email);
      const confirm = async (reply: { status: number; data: unknown }): Promise<number> => {
        expect(reply.status).toBe(201);
        const { id } = (reply.data as { request: { id: string } }).request;
        return (
          await app.api.post(`/payroll-requests/${id}/approve`, {
            token: confirmer.token,
            confirmPassword: PASSWORD,
          })
        ).status;
      };
      const accountOf = () =>
        app.prisma.employee.findUniqueOrThrow({
          where: { id: qcRecordId },
          select: { bankId: true, bankAccountNoHash: true, bankAccountHolder: true },
        });
      await giveAccount(qcRecordId, '0011009876543');

      const changed = await submitOwnRequest(app, qc, qcRecordId, {
        kind: EPayrollRequestKind.Change,
        accountNo: '1903456789012',
      });
      expect(await confirm(changed)).toBe(204);
      expect(await accountOf()).toMatchObject({
        bankAccountNoHash: app.get(PiiHashService).hashOrNull('1903456789012'),
        bankAccountHolder: 'DANG THU TRANG',
      });

      const removed = await submitOwnRequest(app, qc, qcRecordId, {
        kind: EPayrollRequestKind.Remove,
        bankId: null,
        accountNo: null,
        holder: null,
        reason: 'Đã đóng tài khoản',
      });
      expect(await confirm(removed)).toBe(204);
      expect(await accountOf()).toEqual({
        bankId: null,
        bankAccountNoHash: null,
        bankAccountHolder: null,
      });
    });

    it('refuses a bank that is not in the catalogue, under the bank field, at the check already', async () => {
      const qc = await asQc();
      const body = await composeRequestBody(app, qc, qcRecordId, {
        bankId: '6f9a1b2c-0000-4000-8000-00000000dead',
      });

      const checked = await app.api.post('/me/payroll-requests/checks', { token: qc.token, body });
      const sent = await app.api.post('/me/payroll-requests', {
        token: qc.token,
        confirmPassword: PASSWORD,
        body,
      });

      for (const reply of [checked, sent]) {
        expect(reply.status).toBe(400);
        expect(
          fieldsRejectedSchema
            .parse(reply.body)
            .fieldErrors.map(({ field, code }) => `${field}:${code}`),
        ).toEqual(['bankId:BANK_NOT_IN_CATALOGUE']);
      }
      expect(await requestsOf(qcRecordId)).toBe(0);
    });

    it('refuses "Ngân hàng nước ngoài" as a bank that is not in the catalogue (TASK-1491, R131, QT-44.1 a)', async () => {
      const qc = await asQc();
      const foreign = await app.prisma.bank.findUniqueOrThrow({
        where: { code: FOREIGN_BANK_CODE },
        select: { id: true },
      });

      const reply = await submitOwnRequest(app, qc, qcRecordId, { bankId: foreign.id });

      expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
        { field: 'bankId', code: EApiErrorCode.BankNotInCatalogue, mentions: [] },
      ]);
      expect(await requestsOf(qcRecordId)).toBe(0);
    });

    it('asks for the password before it writes (QT-03b, R54)', async () => {
      const qc = await asQc();

      const reply = await app.api.post('/me/payroll-requests', {
        token: qc.token,
        body: await composeRequestBody(app, qc, qcRecordId),
      });

      expect(reply.code).toBe(EApiErrorCode.PasswordConfirmationRequired);
      expect(await requestsOf(qcRecordId)).toBe(0);
    });

    it('stores the number without spaces and dashes, 34 letters and digits at most (E47, R45, R130)', async () => {
      const qc = await asQc();

      const short = await submitOwnRequest(app, qc, qcRecordId, { accountNo: '1234#5678' });
      const sent = await submitOwnRequest(app, qc, qcRecordId, { accountNo: '0011-0098 76543' });

      expect(fieldsRejectedSchema.parse(short.body).fieldErrors).toEqual([
        { field: 'accountNo', code: EApiErrorCode.BankAccountNoInvalid, mentions: [] },
      ]);
      expect(sent.status).toBe(201);
      const stored = await app.prisma.payrollAccountRequest.findFirstOrThrow({
        where: { employeeId: qcRecordId },
        select: { newAccountNoHash: true },
      });
      expect(stored.newAccountNoHash).toBe(app.get(PiiHashService).hashOrNull('0011009876543'));
    });

    it('keeps the letters of a number as capitals, and warns whichever way they are typed (TASK-1483, E131, QT-44.1 d)', async () => {
      const salesId = await recordIdOf(app, group.hoanLong.id, people.salesHead.employeeCode);
      await giveAccount(salesId, 'MINHAN6868');
      const qc = await asQc();

      const warned = await submitOwnRequest(app, qc, qcRecordId, { accountNo: 'minhan6868' });
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId, {
        accountNo: 'minhan6868',
        acknowledged: [EEmployeeWarning.PayrollAccountInUse],
      });
      const head = await openSession(app, people.hrHead.email);
      const dialog = await app.api.get(`/payroll-requests/${id}`, { token: head.token });
      const listed = await app.api.get(`/me/payroll-requests?employeeId=${qcRecordId}`, {
        token: qc.token,
      });

      expect(warned.code).toBe(EApiErrorCode.PayrollAccountInUse);
      expect(dialog.data).toMatchObject({ proposed: { accountNo: 'MINHAN6868' } });
      expect(listed.data).toMatchObject([{ newAccountNo: '******6868' }]);
    });

    it('takes 34 characters grouped with dashes as a banking app writes them (TASK-1483, E130)', async () => {
      const accountNo = `MINHAN6868${'1'.repeat(24)}`;
      const grouped = accountNo.replace(/(.{4})(?=.)/g, '$1 - ');

      const sent = await submitOwnRequest(app, await asQc(), qcRecordId, { accountNo: grouped });

      expect(sent.status).toBe(201);
    });

    it('keeps one waiting request when the owner sends two at once (E36, Đ2e)', async () => {
      const qc = await asQc();

      const [first, second] = await Promise.all([
        submitOwnRequest(app, qc, qcRecordId),
        submitOwnRequest(app, qc, qcRecordId),
      ]);

      expect([first.status, second.status].sort()).toEqual([201, 409]);
      expect([first.code, second.code]).toContain(EApiErrorCode.PayrollRequestPending);
      expect(
        await app.prisma.payrollAccountRequest.count({
          where: { employeeId: qcRecordId, status: EPayrollRequestStatus.Pending },
        }),
      ).toBe(1);
    });

    it('refuses a document someone else uploaded, or one a request already took (R52)', async () => {
      const qc = await asQc();
      const taken = (
        await app.prisma.payrollAccountRequest.findUniqueOrThrow({
          where: {
            id: await sendRequestAs(
              app,
              people.directorMindra.email,
              await recordIdOf(app, group.mindra.id, people.directorMindra.employeeCode),
            ),
          },
          select: { documentId: true },
        })
      ).documentId;

      const foreign = await submitOwnRequest(app, qc, qcRecordId, {
        accountNo: '222233334444',
        documentId: await storeDocument(app, group.people.hrHead.id),
      });
      const reused = await submitOwnRequest(app, qc, qcRecordId, {
        accountNo: '222233334444',
        documentId: taken,
      });

      for (const reply of [foreign, reused]) {
        expect(fieldsRejectedSchema.parse(reply.body).fieldErrors).toEqual([
          { field: 'documentId', code: EApiErrorCode.BankDocumentInvalid, mentions: [] },
        ]);
      }
      expect(await requestsOf(qcRecordId)).toBe(0);
    });
  });

  describe('without the bank document (Đ2h, QT-44.2 f; TASK-1485, TASK-1487, TASK-1489)', () => {
    const listMine = async (query = '') => {
      const { token } = await asQc();
      const reply = await app.api.get(`/me/payroll-requests?employeeId=${qcRecordId}${query}`, {
        token,
      });
      return z.array(rowSchema).parse(reply.data);
    };
    const headSees = async (path: string) => {
      const { token } = await openSession(app, people.hrHead.email);
      return app.api.get(path, { token });
    };

    it('sends a first account, waiting and marked everywhere it shows (TASK-1485, H130)', async () => {
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId, { documentId: null });

      expect(await listMine()).toMatchObject([
        {
          id,
          status: EPayrollRequestStatus.Pending,
          isMissingFile: true,
          documentName: null,
          canOpenDocument: false,
        },
      ]);
      expect((await headSees('/payroll-requests/pending-for-me')).data).toMatchObject([
        { id, isMissingFile: true },
      ]);
      expect((await headSees(`/payroll-requests/${id}`)).data).toMatchObject({
        documentName: '',
        isMissingFile: true,
      });
      const sent = await app.prisma.auditLog.findFirstOrThrow({
        where: { action: EAuditAction.Create, objectId: id },
        select: { after: true },
      });
      expect(sent.after).toMatchObject({ documentName: null });
    });

    it('sends a removal, which is then confirmed (TASK-1487, H131, QT-44.7a a)', async () => {
      await giveAccount(qcRecordId, '0011009876543');
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId, {
        kind: EPayrollRequestKind.Remove,
        bankId: null,
        accountNo: null,
        holder: null,
        reason: 'Đã đóng tài khoản',
        documentId: null,
      });
      const head = await openSession(app, people.hrHead.email);

      const approved = await app.api.post(`/payroll-requests/${id}/approve`, {
        token: head.token,
        confirmPassword: PASSWORD,
      });

      expect(approved.status).toBe(204);
      expect(await listMine()).toMatchObject([
        { status: EPayrollRequestStatus.Approved, isMissingFile: true },
      ]);
    });

    it('takes the empty id the form of the release before sends (TASK-1485)', async () => {
      const sent = await submitOwnRequest(app, await asQc(), qcRecordId, { documentId: '' });

      expect(sent.status).toBe(201);
    });

    it('filters the requests of a record by "Thiếu tệp", alone or with a state (TASK-1489, H132, E132)', async () => {
      const kept = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      const { token } = await asQc();
      await app.api.post(`/me/payroll-requests/${kept}/withdraw`, { token });
      const missing = await sendRequestAs(app, people.qcHead.email, qcRecordId, {
        documentId: null,
      });
      const hr = await openSession(app, people.hrHead.email, { companyId: group.mindra.id });
      const idsForHr = async (query: string): Promise<string[]> =>
        z
          .array(rowSchema)
          .parse(
            (
              await app.api.get(`/employees/${qcRecordId}/payroll-requests${query}`, {
                token: hr.token,
              })
            ).data,
          )
          .map(({ id }) => id);

      expect((await listMine('&isMissingFile=true')).map(({ id }) => id)).toEqual([missing]);
      expect(await listMine('&isMissingFile=true&status=WITHDRAWN')).toEqual([]);
      expect((await listMine()).map(({ id }) => id)).toEqual([missing, kept]);
      expect(await idsForHr('?isMissingFile=true')).toEqual([missing]);
      expect(await idsForHr('')).toEqual([missing, kept]);

      // QT-21b d: the documents went with the personal data, so nothing is said to be missing.
      await app.prisma.employee.update({
        where: { id: qcRecordId },
        data: { personalDataErasedAt: new Date() },
      });
      expect(await listMine('&isMissingFile=true')).toEqual([]);
      expect((await listMine()).map(({ isMissingFile }) => isMissingFile)).toEqual([false, false]);
    });
  });

  describe('nobody sends for someone else (QT-44.2 a, i)', () => {
    it('answers a record of another person as one that does not exist, and logs it (R38)', async () => {
      const qc = await asQc();
      const otherId = await recordIdOf(app, group.mindra.id, people.strategyHead.employeeCode);

      const sent = await submitOwnRequest(app, qc, otherId);
      const checked = await app.api.post('/me/payroll-requests/checks', {
        token: qc.token,
        body: await composeRequestBody(app, qc, otherId),
      });
      const listed = await app.api.get(`/me/payroll-requests?employeeId=${otherId}`, {
        token: qc.token,
      });

      expect([sent.status, checked.status, listed.status]).toEqual([404, 404, 404]);
      expect(await requestsOf(otherId)).toBe(0);
      expect(await rejections(otherId)).toBe(3);
    });

    it('refuses HR for the record of an employee, and has no route of "Nhân viên" left (R39)', async () => {
      const hr = await openSession(app, people.hrHead.email, { companyId: group.mindra.id });

      const own = await submitOwnRequest(app, hr, qcRecordId);
      const oldSubmit = await app.api.post(`/employees/${qcRecordId}/payroll-requests`, {
        token: hr.token,
        companyId: hr.companyId,
        confirmPassword: PASSWORD,
        body: await composeRequestBody(app, hr, qcRecordId),
      });
      const oldUpload = await uploadFile(app.baseUrl, hr, '/employee-documents', 'a.pdf', PDF);

      expect([own.status, oldSubmit.status, oldUpload.status]).toEqual([404, 404, 404]);
      expect(await requestsOf(qcRecordId)).toBe(0);
    });

    it('refuses a record of the same citizen id at another company that is not linked (R40)', async () => {
      const qc = await asQc();
      const citizenIdHash = app.get(PiiHashService).hashOrNull('001190012345');
      await app.prisma.employee.update({ where: { id: qcRecordId }, data: { citizenIdHash } });
      const department = await app.prisma.department.findFirstOrThrow({
        where: { companyId: group.hoanLong.id },
        select: { id: true },
      });
      const twin = await app.prisma.employee.create({
        data: {
          companyId: group.hoanLong.id,
          code: 'NV099',
          fullName: 'Trưởng bộ phận QC',
          departmentId: department.id,
          citizenIdHash,
        },
      });

      const reply = await submitOwnRequest(app, qc, twin.id);
      const profile = await app.api.get('/me/profile', { token: qc.token });

      expect(reply.status).toBe(404);
      expect(await requestsOf(twin.id)).toBe(0);
      expect(
        (profile.data as { personalData: { employeeId: string }[] }).personalData.map(
          ({ employeeId }) => employeeId,
        ),
      ).toEqual([qcRecordId]);
    });

    it('blocks all three routes while the temporary password is not changed (R64)', async () => {
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      const qc = await asQc();
      await app.prisma.user.update({
        where: { id: qc.userId },
        data: { mustChangePassword: true },
      });

      const replies = [
        await submitOwnRequest(app, qc, qcRecordId),
        await upload(qc, 'a.pdf', PDF),
        await app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: qc.token }),
      ];

      expect(replies.map(({ code }) => code)).toEqual([
        EApiErrorCode.PasswordChangeRequired,
        EApiErrorCode.PasswordChangeRequired,
        EApiErrorCode.PasswordChangeRequired,
      ]);
      expect(await requestsOf(qcRecordId)).toBe(1);
    });

    it('does not refuse a resigned record of someone who still works at another company (E59)', async () => {
      const qc = await asQc();
      await createEmployee(app, qc.userId, group.hoanLong.id);
      await app.prisma.employee.update({
        where: { id: qcRecordId },
        data: { status: EmployeeStatus.RESIGNED, resignationDate: new Date('2027-02-01') },
      });

      const reply = await submitOwnRequest(app, qc, qcRecordId);

      expect(reply.status).toBe(201);
    });

    // Project owner, 2026-12-25 and 2026-12-26: someone who resigned everywhere, the account still
    // open, may send, withdraw and see the payroll account requests of their own record, and
    // nothing else. `ResignedGuard` (TASK-1313) lets these seven routes through by `@AllowResigned()`.
    it('R76 opens nothing of another record to someone who resigned everywhere, not even what they sent before', async () => {
      // As the backend before TASK-1353 left it: HR sent the request for the record of someone else.
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      const before = await openSession(app, people.hrHead.email);
      await app.prisma.payrollAccountRequest.update({
        where: { id },
        data: { submittedById: before.userId },
      });
      await resign(app, before.userId);
      const recent = await openSession(app, people.hrHead.email);
      const looked = await lookups();

      for (const { token } of [before, recent]) {
        const at = { token };
        const replies = [
          await app.api.get(`/payroll-requests/${id}/document`, at),
          await app.api.post(`/me/payroll-requests/${id}/withdraw`, at),
          await app.api.get(`/me/payroll-requests?employeeId=${qcRecordId}`, at),
          await app.api.post('/me/payroll-requests/checks', {
            ...at,
            body: await composeRequestBody(app, recent, qcRecordId),
          }),
        ];
        expect(replies.map(({ status }) => status)).toEqual([403, 404, 404, 404]);
      }

      expect(
        (await app.prisma.payrollAccountRequest.findUniqueOrThrow({ where: { id } })).status,
      ).toBe(EPayrollRequestStatus.Pending);
      expect(await lookups()).toBe(looked);
    });

    it('E59 lets someone who resigned everywhere send, see and withdraw for their record, and no more', async () => {
      const { userId } = await asQc();
      await resign(app, userId);
      const qc = await asQc();
      const at = { token: qc.token };

      const banks = await app.api.get('/banks', at);
      const checked = await app.api.post('/me/payroll-requests/checks', {
        ...at,
        body: await composeRequestBody(app, qc, qcRecordId),
      });
      const sent = await submitOwnRequest(app, qc, qcRecordId);
      const { id } = (sent.data as { request: { id: string } }).request;
      const listed = await app.api.get(`/me/payroll-requests?employeeId=${qcRecordId}`, at);
      const document = await fetch(`${app.baseUrl}/payroll-requests/${id}/document`, {
        headers: { authorization: `Bearer ${qc.token}` },
      });
      const withdrawn = await app.api.post(`/me/payroll-requests/${id}/withdraw`, at);
      const others = [
        await app.api.get('/employees', at),
        await app.api.get('/payroll-requests/pending-for-me', at),
        await app.api.get('/me/approver-status', at),
      ];

      expect(
        [banks, checked, sent, listed, document, withdrawn].map(({ status }) => status),
      ).toEqual([200, 204, 201, 200, 200, 204]);
      expect(others.map(answerOf)).toEqual(others.map(() => PROFILE_ONLY));
    });
  });

  describe('an inactive company (QT-16.2 a, b)', () => {
    const deactivate = () =>
      app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

    it('sends nothing for a record of a company that is inactive (R41)', async () => {
      const qc = await asQc();
      await deactivate();

      const sent = await submitOwnRequest(app, qc, qcRecordId);
      const checked = await app.api.post('/me/payroll-requests/checks', {
        token: qc.token,
        body: await composeRequestBody(app, qc, qcRecordId),
      });

      expect([sent.code, checked.code]).toEqual([
        EApiErrorCode.CompanyInactive,
        EApiErrorCode.CompanyInactive,
      ]);
      expect(await requestsOf(qcRecordId)).toBe(0);
    });

    it('withdraws nothing either: the request keeps waiting (E61)', async () => {
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      const qc = await asQc();
      await deactivate();

      const reply = await app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: qc.token });

      expect(reply.code).toBe(EApiErrorCode.CompanyInactive);
      expect(
        (await app.prisma.payrollAccountRequest.findUniqueOrThrow({ where: { id } })).status,
      ).toBe(EPayrollRequestStatus.Pending);
    });
  });

  describe('a number another record uses (Đ2f, Đ2g, QT-44.7b a)', () => {
    const NUMBER = '0011009876543';

    it('warns the owner without naming the other record when they hold no View there (E51)', async () => {
      const salesId = await recordIdOf(app, group.hoanLong.id, people.salesHead.employeeCode);
      await giveAccount(salesId, NUMBER);
      const qc = await asQc();

      const warned = await submitOwnRequest(app, qc, qcRecordId, { accountNo: NUMBER });
      const sent = await submitOwnRequest(app, qc, qcRecordId, {
        accountNo: NUMBER,
        acknowledged: [EEmployeeWarning.PayrollAccountInUse],
      });

      expect(warned.code).toBe(EApiErrorCode.PayrollAccountInUse);
      expect(warned.body).toMatchObject({ mentions: [] });
      expect(JSON.stringify(warned.body)).not.toContain(people.salesHead.employeeCode);
      expect(sent.status).toBe(201);
    });

    it('names the record and its company to someone who holds View there (E52)', async () => {
      await giveAccount(qcRecordId, NUMBER);
      const hr = await openSession(app, people.hrHead.email);
      const ownId = await recordIdOf(app, group.hoanLong.id, people.hrHead.employeeCode);

      const warned = await submitOwnRequest(app, hr, ownId, { accountNo: NUMBER });

      expect(warned.code).toBe(EApiErrorCode.PayrollAccountInUse);
      expect(warned.body).toMatchObject({ mentions: [people.qcHead.employeeCode, 'Mindra'] });
    });

    it('names nothing to someone who resigned everywhere, whatever role is left on paper (R76)', async () => {
      await giveAccount(qcRecordId, NUMBER);
      const { userId } = await openSession(app, people.hrHead.email);
      const ownId = await recordIdOf(app, group.hoanLong.id, people.hrHead.employeeCode);
      await resign(app, userId);
      const hr = await openSession(app, people.hrHead.email);

      const warned = await submitOwnRequest(app, hr, ownId, { accountNo: NUMBER });

      expect(warned.code).toBe(EApiErrorCode.PayrollAccountInUse);
      expect(warned.body).toMatchObject({ mentions: [] });
    });

    it('warns of a number that waits for another record, and never of one of the same account (E54)', async () => {
      const directorId = await recordIdOf(app, group.mindra.id, people.directorMindra.employeeCode);
      await sendRequestAs(app, people.directorMindra.email, directorId, { accountNo: NUMBER });
      const qc = await asQc();
      await createEmployee(app, qc.userId, group.hoanLong.id);
      const second = await app.prisma.employee.findFirstOrThrow({
        where: { userId: qc.userId, companyId: group.hoanLong.id },
        select: { id: true },
      });
      await giveAccount(second.id, '777788889999');

      const waiting = await submitOwnRequest(app, qc, qcRecordId, { accountNo: NUMBER });
      const ownOther = await submitOwnRequest(app, qc, qcRecordId, { accountNo: '777788889999' });

      expect(waiting.code).toBe(EApiErrorCode.PayrollAccountPending);
      expect(waiting.body).toMatchObject({ mentions: [] });
      expect(ownOther.status).toBe(201);
    });
  });

  describe('withdrawing (step 3, Đ3a, QT-44.6 c)', () => {
    it('lets only the sender withdraw, and logs who else tried (H55, R38)', async () => {
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      const hr = await openSession(app, people.hrHead.email, { companyId: group.mindra.id });
      const qc = await asQc();

      const other = await app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: hr.token });
      const oldRoute = await app.api.post(`/payroll-requests/${id}/withdraw`, {
        token: hr.token,
        companyId: hr.companyId,
      });
      const own = await app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: qc.token });

      expect([other.status, oldRoute.status, own.status]).toEqual([404, 404, 204]);
      expect(await rejections(id)).toBe(1);
      const request = await app.prisma.payrollAccountRequest.findUniqueOrThrow({ where: { id } });
      expect(request.status).toBe(EPayrollRequestStatus.Withdrawn);
      expect(request.withdrawnAt).not.toBeNull();
    });

    it('answers Đ3a once the request is closed (R53)', async () => {
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      const qc = await asQc();
      await app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: qc.token });

      const again = await app.api.post(`/me/payroll-requests/${id}/withdraw`, { token: qc.token });

      expect(again.code).toBe(EApiErrorCode.PayrollRequestClosed);
    });
  });

  describe('the payroll account on "Hồ sơ của tôi" (UC 4.2 H1a, H1b)', () => {
    const blockOf = async (session: ISession) => {
      const profile = await app.api.get('/me/profile', { token: session.token });
      const [block] = (profile.data as { personalData: Record<string, unknown>[] }).personalData;
      return block;
    };

    it('offers to ask, then shows what waits with "Rút đề nghị", then why it was rejected (H52, H57)', async () => {
      const qc = await asQc();
      expect(await blockOf(qc)).toMatchObject({
        employeeId: qcRecordId,
        employeeCode: people.qcHead.employeeCode,
        isCompanyActive: true,
        pendingRequest: null,
        lastRejectedRequest: null,
        canSubmitPayrollRequest: true,
      });

      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      expect(await blockOf(qc)).toMatchObject({
        pendingRequest: { id, kind: EPayrollRequestKind.Add, canWithdraw: true },
        canSubmitPayrollRequest: false,
      });

      const head = await openSession(app, people.hrHead.email);
      await app.api.post(`/payroll-requests/${id}/reject`, {
        token: head.token,
        body: { reason: 'Sai tên chủ tài khoản' },
      });
      expect(await blockOf(qc)).toMatchObject({
        pendingRequest: null,
        lastRejectedRequest: { reason: 'Sai tên chủ tài khoản' },
        canSubmitPayrollRequest: true,
      });
    });

    it('forgets the rejection once a later request was withdrawn (E53)', async () => {
      const qc = await asQc();
      const head = await openSession(app, people.hrHead.email);
      const first = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      await app.api.post(`/payroll-requests/${first}/reject`, {
        token: head.token,
        body: { reason: 'Sai tên chủ tài khoản' },
      });
      const second = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      await app.api.post(`/me/payroll-requests/${second}/withdraw`, { token: qc.token });

      expect(await blockOf(qc)).toMatchObject({
        pendingRequest: null,
        lastRejectedRequest: null,
        canSubmitPayrollRequest: true,
      });
    });

    it('still shows the record of an inactive company, with nothing to send (H58)', async () => {
      const qc = await asQc();
      await app.prisma.company.update({
        where: { id: group.mindra.id },
        data: { status: ECompanyStatus.Inactive },
      });

      expect(await blockOf(qc)).toMatchObject({
        companyName: 'Mindra',
        isCompanyActive: false,
        canSubmitPayrollRequest: false,
      });
    });
  });

  describe('the requests of my record (step 5, Bảng 3.8)', () => {
    it('lists them newest first, masked, with "Mở" for the ones I sent, and filters by state (H56, E57)', async () => {
      const qc = await asQc();
      const empty = await app.api.get(`/me/payroll-requests?employeeId=${qcRecordId}`, {
        token: qc.token,
      });
      const first = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      await app.api.post(`/me/payroll-requests/${first}/withdraw`, { token: qc.token });
      const second = await sendRequestAs(app, people.qcHead.email, qcRecordId);

      const all = await app.api.get(`/me/payroll-requests?employeeId=${qcRecordId}`, {
        token: qc.token,
      });
      const withdrawn = await app.api.get(
        `/me/payroll-requests?employeeId=${qcRecordId}&status=${EPayrollRequestStatus.Withdrawn}`,
        { token: qc.token },
      );

      expect(empty.data).toEqual([]);
      const rows = z.array(rowSchema).parse(all.data);
      expect(rows.map(({ id }) => id)).toEqual([second, first]);
      expect(rows[0]).toMatchObject({
        newAccountNo: '*********9012',
        canOpenDocument: true,
        documentName: 'Giay-xac-nhan-TK.pdf',
      });
      expect(
        z
          .array(rowSchema)
          .parse(withdrawn.data)
          .map(({ id }) => id),
      ).toEqual([first]);
    });

    it('opens the document for its sender and logs the opening (H56)', async () => {
      const id = await sendRequestAs(app, people.qcHead.email, qcRecordId);
      const qc = await asQc();

      const response = await fetch(`${app.baseUrl}/payroll-requests/${id}/document`, {
        headers: { Authorization: `Bearer ${qc.token}` },
      });

      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer())).toEqual(PDF);
      expect(
        await app.prisma.auditLog.count({ where: { action: EAuditAction.Reveal, objectId: id } }),
      ).toBe(1);
    });
  });
});
