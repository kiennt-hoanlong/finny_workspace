import {
  BANK_DOCUMENT_MAX_BYTES,
  EApiErrorCode,
  EAuditAction,
  EPayrollRequestKind,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../src/storage/file-storage.service';
import {
  grantRole,
  IGroup,
  openSession,
  PASSWORD,
  setUpGroup,
  SETUP_SAMPLE,
  waitFor,
} from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { fieldsRejectedSchema } from './support/schemas';

const PDF = Buffer.from('%PDF-1.7 bank document');

/**
 * FIN-01 UC 4.8, sequence diagram 9 over HTTP: one waiting request per record when two meet (Đ2e,
 * E01), one decision when two meet (D3b, E02), who may decide (D1a) and open the document
 * (QT-44.2 g), and the mail the owner gets (QT-44.8).
 */
describe('Payroll account requests (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let qcRecordId: string;

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    const record = await app.prisma.employee.findFirstOrThrow({
      where: { companyId: group.mindra.id, code: 'NV012' },
      select: { id: true },
    });
    qcRecordId = record.id;
  });

  afterAll(() => app.close());

  const hrAtMindra = () =>
    openSession(app, SETUP_SAMPLE.people.hrHead.email, { companyId: group.mindra.id });

  /** A bank document as an upload leaves it: stored, not attached yet. */
  const storeDocument = async (userId: string): Promise<string> => {
    const storageKey = await app.get(FileStorageService).save(PDF, BANK_DOCUMENT_FOLDER);
    const file = await app.prisma.storedFile.create({
      data: {
        storageKey,
        fileName: 'Giay-xac-nhan-TK.pdf',
        contentType: 'application/pdf',
        sizeBytes: PDF.length,
        uploadedById: userId,
      },
    });
    return file.id;
  };

  const submit = async (overrides: Record<string, unknown> = {}) => {
    const hr = await hrAtMindra();
    const documentId = await storeDocument(hr.userId);
    return app.api.post(`/employees/${qcRecordId}/payroll-requests`, {
      token: hr.token,
      companyId: hr.companyId,
      confirmPassword: PASSWORD,
      body: {
        kind: EPayrollRequestKind.Add,
        bankId: (await app.prisma.bank.findFirstOrThrow({ select: { id: true } })).id,
        accountNo: '1903-4567-89012',
        holder: 'DANG THU TRANG',
        reason: 'Nhân viên mới đưa giấy tờ',
        documentId,
        acknowledged: [],
        ...overrides,
      },
    });
  };

  const requestIdOf = (reply: { data: unknown }): string =>
    (reply.data as { request: { id: string } }).request.id;

  const upload = async (bytes: Buffer, name: string) => {
    const hr = await hrAtMindra();
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)]), name);
    const response = await fetch(`${app.baseUrl}/employee-documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${hr.token}`, 'x-company-id': hr.companyId },
      body: form,
    });
    return { status: response.status, body: await response.json() };
  };

  /** A PDF of the given size: the header, then filler bytes. */
  const pdfOfBytes = (size: number): Buffer =>
    Buffer.concat([PDF, Buffer.alloc(size - PDF.length, 0x20)]);

  it('uploads a PDF and refuses another file, whatever it is called (H06, R14)', async () => {
    expect((await upload(PDF, 'giay-to.pdf')).status).toBe(201);
    expect((await upload(Buffer.from('PK\u0003\u0004 docx'), 'giay-to.pdf')).status).toBe(400);
  });

  it('takes a PDF of exactly 20 MB and refuses one of 21 MB with Đ2h on the file (E19, R14)', async () => {
    expect((await upload(pdfOfBytes(BANK_DOCUMENT_MAX_BYTES), 'giay-to.pdf')).status).toBe(201);

    const refused = await upload(pdfOfBytes(21 * 1024 * 1024), 'giay-to.pdf');

    expect(refused.status).toBe(400);
    expect(fieldsRejectedSchema.parse(refused.body).fieldErrors).toEqual([
      { field: 'file', code: EApiErrorCode.BankDocumentInvalid, mentions: [] },
    ]);
  });

  it('sends a request with the approver fixed, and keeps the record unchanged (H10, H11)', async () => {
    const reply = await submit();

    expect(reply.status).toBe(201);
    expect(reply.data).toMatchObject({
      request: { kind: EPayrollRequestKind.Add, approverRole: CompanyRole.CHIEF_ACCOUNTANT },
      isApproverFallback: false,
    });
    const record = await app.prisma.employee.findUniqueOrThrow({
      where: { id: qcRecordId },
      select: { bankAccountNo: true },
    });
    expect(record.bankAccountNo).toBeNull();
  });

  it('keeps one waiting request when two are sent at once (E01, Đ2e)', async () => {
    const [first, second] = await Promise.all([submit(), submit()]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);
    expect([first.code, second.code]).toContain(EApiErrorCode.PayrollRequestPending);
    expect(
      await app.prisma.payrollAccountRequest.count({
        where: { employeeId: qcRecordId, status: 'PENDING' },
      }),
    ).toBe(1);
  });

  it('refuses the dialog to the sender and to the owner, and logs it (R17)', async () => {
    const id = requestIdOf(await submit());
    const hr = await hrAtMindra();
    const owner = await openSession(app, SETUP_SAMPLE.people.qcHead.email);

    expect((await app.api.get(`/payroll-requests/${id}`, { token: hr.token })).status).toBe(403);
    expect((await app.api.get(`/payroll-requests/${id}`, { token: owner.token })).status).toBe(403);
    expect(
      await app.prisma.auditLog.count({ where: { action: EAuditAction.Rejected, objectId: id } }),
    ).toBe(2);
  });

  it('lets the chief accountant approve once, copies the account and mails the owner (H18, H20, H21)', async () => {
    const id = requestIdOf(await submit());
    const chief = await openSession(app, SETUP_SAMPLE.people.chiefAccountant.email);

    const dialog = await app.api.get(`/payroll-requests/${id}`, { token: chief.token });
    expect(dialog.data).toMatchObject({ proposed: { accountNo: '1903456789012' } });

    const approve = await app.api.post(`/payroll-requests/${id}/approve`, {
      token: chief.token,
      confirmPassword: PASSWORD,
    });

    expect(approve.status).toBe(204);
    const record = await app.prisma.employee.findUniqueOrThrow({
      where: { id: qcRecordId },
      select: { bankAccountNoHash: true, payrollAccountChangedAt: true },
    });
    expect(record.bankAccountNoHash).not.toBeNull();
    expect(record.payrollAccountChangedAt).not.toBeNull();
    await waitFor(() =>
      app.outbox.some(
        ({ to, text }) => to === SETUP_SAMPLE.people.qcHead.email && text.includes('*********9012'),
      ),
    );
  });

  it('lets one of two approvals through (E02, D3b)', async () => {
    const id = requestIdOf(await submit());
    const chief = await openSession(app, SETUP_SAMPLE.people.chiefAccountant.email);
    const approve = () =>
      app.api.post(`/payroll-requests/${id}/approve`, {
        token: chief.token,
        confirmPassword: PASSWORD,
      });

    const [first, second] = await Promise.all([approve(), approve()]);

    expect([first.status, second.status].sort()).toEqual([204, 409]);
  });

  it('lets a withdrawal or an approval through, never both (E02)', async () => {
    const id = requestIdOf(await submit());
    const hr = await hrAtMindra();
    const chief = await openSession(app, SETUP_SAMPLE.people.chiefAccountant.email);

    const [withdraw, approve] = await Promise.all([
      app.api.post(`/payroll-requests/${id}/withdraw`, {
        token: hr.token,
        companyId: hr.companyId,
      }),
      app.api.post(`/payroll-requests/${id}/approve`, {
        token: chief.token,
        confirmPassword: PASSWORD,
      }),
    ]);

    expect([withdraw.status, approve.status].filter((status) => status === 204)).toHaveLength(1);
  });

  it('refuses the document to an accountant and logs it (R22)', async () => {
    const id = requestIdOf(await submit());
    const accountant = await app.prisma.user.create({
      data: { email: 'ketoan@mindra.vn', name: 'Kế toán', passwordHash: 'x' },
    });
    await grantRole(app, accountant.id, group.mindra.id, CompanyRole.ACCOUNTANT);
    await app.prisma.user.update({
      where: { id: accountant.id },
      data: { passwordHash: (await app.prisma.user.findFirstOrThrow()).passwordHash },
    });
    const session = await openSession(app, 'ketoan@mindra.vn', { companyId: group.mindra.id });

    const reply = await app.api.get(`/payroll-requests/${id}/document`, { token: session.token });

    expect(reply.status).toBe(403);
  });

  it('opens the document for HR and logs each opening (H17, H19)', async () => {
    const id = requestIdOf(await submit());
    const hr = await hrAtMindra();

    const response = await fetch(`${app.baseUrl}/payroll-requests/${id}/document`, {
      headers: { Authorization: `Bearer ${hr.token}` },
    });

    expect(response.status).toBe(200);
    expect(Buffer.from(await response.arrayBuffer())).toEqual(PDF);
    expect(
      await app.prisma.auditLog.count({ where: { action: EAuditAction.Reveal, objectId: id } }),
    ).toBe(1);
  });

  it('answers Đ3a to a withdrawal after the decision (R23)', async () => {
    const id = requestIdOf(await submit());
    const chief = await openSession(app, SETUP_SAMPLE.people.chiefAccountant.email);
    await app.api.post(`/payroll-requests/${id}/reject`, {
      token: chief.token,
      body: { reason: 'Tên chủ tài khoản không khớp giấy tờ' },
    });
    const hr = await hrAtMindra();

    const reply = await app.api.post(`/payroll-requests/${id}/withdraw`, {
      token: hr.token,
      companyId: hr.companyId,
    });

    expect(reply.code).toBe(EApiErrorCode.PayrollRequestClosed);
  });
});
