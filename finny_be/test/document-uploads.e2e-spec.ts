import { EApiErrorCode } from '@finny/shared';
import { FileStorageService } from '../src/storage/file-storage.service';
import { IGroup, ISession, openSession, setUpGroup } from './support/actors';
import { uploadFile } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  BLANK_PDF,
  HEIC_HEAD,
  OPEN_PASSWORD_PDF,
  OWNER_PASSWORD_PDF,
  PIXEL_JPEG,
  PIXEL_PNG,
  PIXEL_WEBP,
} from './support/documents';

const { UploadFileInvalid, UploadFileTypeNotAllowed } = EApiErrorCode;
/** A route takes 20 files a minute from one address: not the one the other files send from. */
const IP = '203.0.113.171';
const ROUTES = ['fiscal-years', 'accounting-regulations', 'cash-sources'];

/** FIN-02 mục 2.3 dòng 17: what the file fields of FIN-02 take, whoever sends it. */
describe('The files of the forms of FIN-02 (e2e)', () => {
  let app: ITestApp;
  let group: IGroup;
  let ktt: ISession;
  let save: jest.SpyInstance;

  beforeAll(async () => {
    app = await startApp();
    save = jest.spyOn(app.get(FileStorageService), 'save');
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    group = await setUpGroup(app);
    ktt = await openSession(app, group.people.chiefAccountant.email, {
      companyId: group.hoanLong.id,
    });
    save.mockClear();
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await app.close();
  });

  const send = (route: string, fileName: string, bytes: Buffer) =>
    uploadFile(app.baseUrl, { ...ktt, ip: IP }, `/${route}/attachments/upload`, fileName, bytes);

  it.each(ROUTES)('H26, E63, E89 %s keeps a PDF or a photo that opens', async (route) => {
    const replies = [
      await send(route, 'thong-bao.PDF', BLANK_PDF),
      await send(route, 'chi-xem.pdf', OWNER_PASSWORD_PDF),
      await send(route, 'anh.jpg', PIXEL_JPEG),
      await send(route, 'anh.png', PIXEL_PNG),
    ];

    expect(replies.map(({ status }) => status)).toEqual([201, 201, 201, 201]);
    expect(await app.prisma.storedFile.count()).toBe(4);
  });

  it.each(ROUTES)('R29, R30, R52, R54 %s keeps nothing of any other', async (route) => {
    const refusals = [
      await send(route, 'bang-ke.docx', Buffer.from('PK')),
      await send(route, 'anh.webp', PIXEL_WEBP),
      await send(route, 'anh.jpg', HEIC_HEAD),
      await send(route, 'cut.pdf', BLANK_PDF.subarray(0, -8)),
      await send(route, 'cut.jpg', PIXEL_JPEG.subarray(0, -2)),
      await send(route, 'cut.png', PIXEL_PNG.subarray(0, -12)),
      await send(route, 'mat-khau.pdf', OPEN_PASSWORD_PDF),
    ];

    expect(refusals.map(({ status, code }) => [status, code])).toEqual([
      [400, UploadFileTypeNotAllowed],
      [400, UploadFileTypeNotAllowed],
      [400, UploadFileInvalid],
      [400, UploadFileInvalid],
      [400, UploadFileInvalid],
      [400, UploadFileInvalid],
      [400, UploadFileInvalid],
    ]);
    // Nothing of the library is told.
    expect(JSON.stringify(refusals.map(({ body }) => body))).not.toMatch(/password|pdf\.js/i);
    expect(save).not.toHaveBeenCalled();
    expect(await app.prisma.storedFile.count()).toBe(0);
  });

  it('the evidence of a request to the CEO takes any file as before', async () => {
    expect((await send('approvals', 'bang-ke.docx', Buffer.from('PK'))).status).toBe(201);
  });
});
