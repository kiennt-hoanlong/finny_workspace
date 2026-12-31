import { EPayrollRequestKind } from '@finny/shared';
import { BANK_DOCUMENT_FOLDER, FileStorageService } from '../../src/storage/file-storage.service';
import { ISession, openSession, PASSWORD } from './actors';
import { IReply } from './api';
import { ITestApp } from './app';
import { BLANK_PDF } from './documents';

export const PDF = BLANK_PDF;

/** A bank document as an upload leaves it: stored, not attached yet. */
export const storeDocument = async (app: ITestApp, userId: string): Promise<string> => {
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

export const recordIdOf = async (app: ITestApp, companyId: string, code: string): Promise<string> =>
  (
    await app.prisma.employee.findFirstOrThrow({
      where: { companyId, code },
      select: { id: true },
    })
  ).id;

/** The body of a request for a first account, with a document the sender uploaded. */
export const composeRequestBody = async (
  app: ITestApp,
  session: ISession,
  employeeId: string,
  overrides: Record<string, unknown> = {},
): Promise<Record<string, unknown>> => ({
  employeeId,
  kind: EPayrollRequestKind.Add,
  bankId: (await app.prisma.bank.findFirstOrThrow({ select: { id: true } })).id,
  accountNo: '1903-4567-89012',
  holder: 'DANG THU TRANG',
  reason: 'Mở tài khoản mới',
  documentId: await storeDocument(app, session.userId),
  acknowledged: [],
  ...overrides,
});

/**
 * The owner of a record sends a request for it on "Hồ sơ của tôi" (QT-44.2 a): no working company
 * goes with it, the password does.
 */
export const submitOwnRequest = async (
  app: ITestApp,
  session: ISession,
  employeeId: string,
  overrides: Record<string, unknown> = {},
): Promise<IReply> =>
  app.api.post('/me/payroll-requests', {
    token: session.token,
    confirmPassword: PASSWORD,
    body: await composeRequestBody(app, session, employeeId, overrides),
  });

/** Signs the owner in and sends; answers the id of the request that now waits. */
export const sendRequestAs = async (
  app: ITestApp,
  email: string,
  employeeId: string,
  overrides: Record<string, unknown> = {},
): Promise<string> => {
  const reply = await submitOwnRequest(app, await openSession(app, email), employeeId, overrides);
  if (reply.status !== 201) {
    throw new Error(`sending a request answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
  return (reply.data as { request: { id: string } }).request.id;
};
