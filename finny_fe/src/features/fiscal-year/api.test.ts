import { delay, http, HttpResponse } from 'msw';

import { REQUEST_TIMEOUT_MS } from '@/lib';
import { server } from '@/test-utils';

import { uploadFiscalYearFile } from './api';
import { FISCAL_YEAR_FILE_UPLOAD_TIMEOUT_MS } from './config';

describe('uploadFiscalYearFile', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('waits 120 seconds for the file store, past the wait of any other call', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let requests = 0;
    server.use(
      http.post('*/api/backend/fiscal-years/files', async () => {
        requests += 1;
        await delay('infinite');
        return HttpResponse.json(null);
      }),
    );
    let outcome: unknown = 'waiting';

    const upload = uploadFiscalYearFile(new File(['pdf'], 'bctc.pdf')).catch((error: unknown) => {
      outcome = error;
    });
    // The file is read first, in real time: the wait starts once the request is on its way.
    await vi.waitFor(() => expect(requests).toBe(1));
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS * 2);
    expect(outcome).toBe('waiting');
    await vi.advanceTimersByTimeAsync(FISCAL_YEAR_FILE_UPLOAD_TIMEOUT_MS);
    await upload;

    expect(FISCAL_YEAR_FILE_UPLOAD_TIMEOUT_MS).toBe(120_000);
    expect(outcome).toMatchObject({ name: 'TimeoutError' });
    // A write that timed out may have been carried out: it is not sent again.
    expect(requests).toBe(1);
  });
});
