import { EApiErrorCode, EPartnerImportRowAction, EPartnerImportStatus } from '@finny/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { hasErrorCode } from '@/lib';
import {
  partnerImportFixture,
  partnerImportPendingRowFixture,
  partnerImportPendingRowPageFixture,
  partnerImportRowPageFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import { PARTNER_IMPORT_POLL_MS } from './queries';
import {
  usePartnerImportPendingCountQuery,
  usePartnerImportQuery,
  usePartnerImportRowsQuery,
  useResolvePartnerImportRowMutation,
} from './use-partner-imports';

import type { JsonBodyType } from 'msw';

/** Counts the GETs to `path`, answering each with what `answer` gives for its number. */
const countGets = (path: string, answer: (count: number) => JsonBodyType): (() => number) => {
  let count = 0;
  server.use(
    http.get(path, () => {
      count += 1;
      return HttpResponse.json(answer(count));
    }),
  );
  return () => count;
};

const ImportProbe = () => {
  const { data } = usePartnerImportQuery(partnerImportFixture.id);
  const rows = usePartnerImportRowsQuery(data, {});
  const pending = usePartnerImportPendingCountQuery();
  return (
    <dl>
      <dt>status</dt>
      <dd>{data?.status}</dd>
      <dt>rows</dt>
      <dd>{rows.data?.items.length}</dd>
      <dt>pending</dt>
      <dd>{pending.data}</dd>
    </dl>
  );
};

const ResolveProbe = () => {
  const pending = usePartnerImportPendingCountQuery();
  const resolve = useResolvePartnerImportRowMutation();
  const onClick = () =>
    resolve.mutate({
      id: partnerImportPendingRowFixture.id,
      input: { action: EPartnerImportRowAction.CreateNew },
    });
  return (
    <>
      <p>{pending.data}</p>
      <button onClick={onClick} type="button">
        resolve
      </button>
      <p role="alert">
        {hasErrorCode(resolve.error, EApiErrorCode.PartnerImportRowDecided) ? 'decided' : ''}
      </p>
    </>
  );
};

describe('partner import hooks', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reads a running import again until it finishes, and only then reads what it wrote', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const statuses = [EPartnerImportStatus.Processing, EPartnerImportStatus.Completed];
    countGets('*/partner-imports/:id', (count) => ({
      ...partnerImportFixture,
      status: statuses[Math.min(count, statuses.length) - 1],
    }));
    const rowReads = countGets('*/partner-imports/:id/rows', () => partnerImportRowPageFixture);
    const pendingReads = countGets(
      '*/partner-import-rows/pending',
      () => partnerImportPendingRowPageFixture,
    );

    renderWithProviders(<ImportProbe />);
    await screen.findByText(EPartnerImportStatus.Processing);
    await waitFor(() => expect(pendingReads()).toBe(1));
    const rowReadsWhileRunning = rowReads();
    act(() => {
      vi.advanceTimersByTime(PARTNER_IMPORT_POLL_MS);
    });

    await screen.findByText(EPartnerImportStatus.Completed);
    expect(rowReadsWhileRunning).toBe(0);
    await screen.findByText(String(partnerImportRowPageFixture.items.length));
    await waitFor(() => expect(pendingReads()).toBe(2));
  });

  it('reads the rows waiting again after a decision, even one someone else made first', async () => {
    const pendingReads = countGets(
      '*/partner-import-rows/pending',
      () => partnerImportPendingRowPageFixture,
    );
    server.use(
      http.post('*/partner-import-rows/:id/resolve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerImportRowDecided }, { status: 409 }),
      ),
    );

    renderWithProviders(<ResolveProbe />);
    await waitFor(() => expect(pendingReads()).toBe(1));
    fireEvent.click(screen.getByRole('button', { name: 'resolve' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('decided');
    await waitFor(() => expect(pendingReads()).toBe(2));
  });
});
