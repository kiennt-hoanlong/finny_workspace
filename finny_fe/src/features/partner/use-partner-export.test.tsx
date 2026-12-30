import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { REQUEST_TIMEOUT_MS } from '@/lib';
import { partnerExportRowFixture, renderWithProviders, server } from '@/test-utils';

import { PartnerExportButton } from './components/partner-export-button';
import { PartnerSearchInput } from './components/partner-search-input';
import { usePartnerExport } from './use-partner-export';

import type { Sheet } from 'write-excel-file/browser';

const writer = vi.hoisted(() => {
  const toFile = vi.fn<(fileName: string) => Promise<void>>(() => Promise.resolve());
  const writeXlsxFile = vi.fn<(sheets: Sheet<Blob>[]) => { toFile: typeof toFile }>(() => ({
    toFile,
  }));
  return { toFile, writeXlsxFile };
});

vi.mock('write-excel-file/browser', () => ({ default: writer.writeXlsxFile }));

// The search box waits an hour here before it searches, longer than any test: a search reaches the
// URL only when the box is left, however slow the computer that runs the tests.
vi.mock('./search-params', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  PARTNER_SEARCH_DEBOUNCE_MS: 3_600_000,
}));

/** A second click that lands before the button is disabled: two starts in one event. */
const DoubleStart = () => {
  const { start, isExporting } = usePartnerExport();
  return (
    <button
      disabled={isExporting}
      type="button"
      onClick={() => {
        start();
        start();
      }}
    >
      Export twice
    </button>
  );
};

/** "Xuất ra Excel" with the reason the page shows over the list. */
const ExportWithReason = () => {
  const partnerExport = usePartnerExport();
  return (
    <>
      <PartnerExportButton partnerExport={partnerExport} />
      <p>{partnerExport.errorText}</p>
    </>
  );
};

/** The search box and "Xuất ra Excel" of the list page. */
const SearchAndExport = () => {
  const partnerExport = usePartnerExport();
  return (
    <>
      <PartnerSearchInput />
      <PartnerExportButton partnerExport={partnerExport} />
    </>
  );
};

describe('usePartnerExport', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('says that the export failed when the browser stops waiting for the rows (6b)', async () => {
    server.use(http.post('*/partners/export', async () => delay('infinite')));
    renderWithProviders(<ExportWithReason />);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    fireEvent.click(screen.getByRole('button', { name: 'Export to Excel' }));
    await act(async () => vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS));
    vi.useRealTimers();

    // Not the sentence of a write, which may have gone through: the rows were only read.
    expect(await screen.findByText('The export failed. Try again')).toBeInTheDocument();
  });

  it('takes the search just typed, before the list has searched for it (QT-36 a)', async () => {
    const queries: URLSearchParams[] = [];
    server.use(
      http.post('*/partners/export', ({ request }) => {
        queries.push(new URL(request.url).searchParams);
        return HttpResponse.json([partnerExportRowFixture]);
      }),
    );
    renderWithProviders(<SearchAndExport />, { hasUrlMemory: true });

    // The pause the box waits for never comes: only leaving it for the button can search.
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search partners' }), 'minh an');
    await userEvent.click(screen.getByRole('button', { name: 'Export to Excel' }));

    await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
    expect(queries.map((query) => query.get('q'))).toEqual(['minh an']);
  });

  it('asks for one file when started twice at once, and keeps no row once it is saved', async () => {
    let requests = 0;
    server.use(
      http.post('*/partners/export', () => {
        requests += 1;
        return HttpResponse.json([partnerExportRowFixture]);
      }),
    );
    const { queryClient } = renderWithProviders(<DoubleStart />);

    await userEvent.click(screen.getByRole('button', { name: 'Export twice' }));

    await waitFor(() => expect(writer.toFile).toHaveBeenCalledTimes(1));
    expect(requests).toBe(1);
    // Up to 20 000 rows: the mutation that brought them leaves the cache with the file saved.
    await waitFor(() => expect(queryClient.getMutationCache().getAll()).toHaveLength(0));
  });
});
