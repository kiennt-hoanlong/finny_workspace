import { EApiErrorCode } from '@finny/shared';
import { delay, http, HttpResponse } from 'msw';

import { hasErrorCode, REQUEST_TIMEOUT_MS } from '@/lib';
import { server } from '@/test-utils';

import { uploadFile } from './api';
import { STORED_FILE_UPLOAD_TIMEOUT_MS } from './config';
import { getLostFile } from './upload-rules';

describe('uploadFile (POST <module>/attachments/upload)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the file as multipart in the field "file" and reads what the store kept', async () => {
    let type: string | null = null;
    let body = '';
    server.use(
      http.post('*/api/backend/cash-sources/attachments/upload', async ({ request }) => {
        type = request.headers.get('content-type');
        body = await request.text();
        return HttpResponse.json(
          { storedFileId: 'f-1', fileName: 'bctc.pdf', byteSize: 3, duplicateOf: null },
          { status: 201 },
        );
      }),
    );

    const stored = await uploadFile(
      '/cash-sources/attachments/upload',
      new File(['pdf'], 'bctc.pdf', { type: 'application/pdf' }),
    );

    expect(stored).toEqual({
      storedFileId: 'f-1',
      fileName: 'bctc.pdf',
      byteSize: 3,
      duplicateOf: null,
    });
    expect(type).toMatch(/^multipart\/form-data; ?boundary=/);
    expect(body).toContain('name="file"');
  });

  it('rejects with the code of the store: too large, not kept', async () => {
    server.use(
      http.post('*/api/backend/cash-sources/attachments/upload', () =>
        HttpResponse.json(
          { code: EApiErrorCode.UploadFileNotStored, mentions: [] },
          { status: 503 },
        ),
      ),
    );

    const failure = await uploadFile(
      '/cash-sources/attachments/upload',
      new File(['pdf'], 'bctc.pdf'),
    ).catch((error: unknown) => error);

    expect(hasErrorCode(failure, EApiErrorCode.UploadFileNotStored)).toBe(true);
  });

  it('names the file a refusal "too large" is about, as the store stops reading it (413)', async () => {
    server.use(
      http.post('*/api/backend/cash-sources/attachments/upload', () =>
        HttpResponse.json({ code: EApiErrorCode.UploadFileTooLarge }, { status: 413 }),
      ),
    );

    const failure = await uploadFile(
      '/cash-sources/attachments/upload',
      new File(['pdf'], 'bctc.pdf'),
    ).catch((error: unknown) => error);

    expect(hasErrorCode(failure, EApiErrorCode.UploadFileTooLarge)).toBe(true);
    expect(failure).toMatchObject({ mentions: ['bctc.pdf'] });
  });

  it('R107: marks a file whose upload got no answer, so the form knows it is not its save', async () => {
    server.use(
      http.post('*/api/backend/cash-sources/attachments/upload', () => HttpResponse.error()),
    );
    const file = new File(['pdf'], 'bctc.pdf');

    const failure = await uploadFile('/cash-sources/attachments/upload', file).catch(
      (error: unknown) => error,
    );

    expect(getLostFile(failure)).toBe(file);
  });

  it('waits 120 seconds for the file store, past the wait of any other call, and never again', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let requests = 0;
    server.use(
      http.post('*/api/backend/cash-sources/attachments/upload', async () => {
        requests += 1;
        await delay('infinite');
        return HttpResponse.json(null);
      }),
    );
    let outcome: unknown = 'waiting';

    const upload = uploadFile(
      '/cash-sources/attachments/upload',
      new File(['pdf'], 'bctc.pdf'),
    ).catch((error: unknown) => {
      outcome = error;
    });
    await vi.waitFor(() => expect(requests).toBe(1));
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 2);
    expect(outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(STORED_FILE_UPLOAD_TIMEOUT_MS);
    await upload;

    expect(STORED_FILE_UPLOAD_TIMEOUT_MS).toBe(120_000);
    expect(outcome).toMatchObject({ name: 'TimeoutError' });
    expect(requests).toBe(1);
  });
});
