import { useState } from 'react';

import { EApiErrorCode, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useAccountingOverviewQuery } from '@/features/journal';
import {
  accountingOverviewFixture,
  payrollAccountIdFixtures,
  payrollImportDraftDetailFixture,
  payrollImportFixture,
  payrollImportPageFixture,
  payrollImportPostedDetailFixture,
  payrollImportRefusalFixtures,
  renderWithProviders,
  server,
} from '@/test-utils';

import {
  useCancelPayrollImportMutation,
  useCreatePayrollImportMutation,
  useDeletePayrollImportMutation,
  useDismissPayrollMarkMutation,
  usePayrollImportEntriesQuery,
  usePayrollImportQuery,
  usePayrollImportsQuery,
  usePostPayrollImportMutation,
} from './hooks';

const { id } = payrollImportDraftDetailFixture;
const postedId = payrollImportPostedDetailFixture.id;
const upload = {
  salaryMonth: '2026-09',
  file: new File(['PK'], 'bang-luong-09-2026.xlsx'),
  accounts: payrollAccountIdFixtures,
};
const corrected = { ...upload, file: new File(['PK'], 'bang-luong-09-2026-sua.xlsx') };

/** A page that shows the list, one import and the "Kế toán" figures, and can do every write. */
const ImportProbe = () => {
  const list = usePayrollImportsQuery({});
  const detail = usePayrollImportQuery(id);
  const overview = useAccountingOverviewQuery();
  const create = useCreatePayrollImportMutation();
  const post = usePostPayrollImportMutation();
  const cancel = useCancelPayrollImportMutation();
  const remove = useDeletePayrollImportMutation();
  const dismiss = useDismissPayrollMarkMutation(() => undefined);
  const isReady = list.isSuccess && detail.isSuccess && overview.isSuccess;
  const actions = {
    import: () => create.mutate(upload),
    'import corrected': () => create.mutate(corrected),
    post: () => post.mutate({ id, version: 1 }),
    cancel: () => cancel.mutate({ id, version: 2, reason: 'Nhập nhầm tháng' }),
    delete: () => remove.mutate({ id, version: 1 }),
    dismiss: () => dismiss.mutate({ importId: id, entryId: 'je-pi-2026-09-07' }),
  };
  const statuses = [create, post, cancel, remove, dismiss].map(({ status }) => status);
  return (
    <>
      <p>{isReady ? 'ready' : 'loading'}</p>
      {Object.entries(actions).map(([name, act]) => (
        <button key={name} onClick={act} type="button">
          {name}
        </button>
      ))}
      <p role="status">{statuses.join(' ')}</p>
    </>
  );
};

/** How often each of the three things a write changes is read. */
const countReads = () => {
  const reads = { list: 0, detail: 0, overview: 0 };
  server.use(
    http.get('*/payroll-imports', () => {
      reads.list += 1;
      return HttpResponse.json(payrollImportPageFixture);
    }),
    http.get('*/payroll-imports/:id', () => {
      reads.detail += 1;
      return HttpResponse.json(payrollImportDraftDetailFixture);
    }),
    http.get('*/accounting/overview', () => {
      reads.overview += 1;
      return HttpResponse.json(accountingOverviewFixture);
    }),
  );
  return reads;
};

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const renderProbe = async () => {
  const reads = countReads();
  const { unmount } = renderWithProviders(<ImportProbe />);
  expect(await screen.findByText('ready')).toBeInTheDocument();
  expect(reads).toEqual({ list: 1, detail: 1, overview: 1 });
  return { reads, unmount };
};

const expectSettled = async (outcome: 'success' | 'error') =>
  waitFor(() => {
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(outcome);
    expect(status).not.toHaveTextContent('pending');
  });

describe('payroll import hooks', () => {
  it.each(['import', 'post', 'cancel', 'dismiss'])(
    'after "%s" reads the list, the import and the figures of the "Kế toán" page again',
    async (action) => {
      const { reads } = await renderProbe();

      press(action);

      await waitFor(() => expect(reads).toEqual({ list: 2, detail: 2, overview: 2 }));
      await expectSettled('success');
    },
  );

  it('after a delete reads the list and the figures again, but not the import that is gone', async () => {
    const { reads } = await renderProbe();

    press('delete');

    await waitFor(() => expect(reads).toMatchObject({ list: 2, overview: 2 }));
    await expectSettled('success');
    expect(reads.detail).toBe(1);
  });

  it.each([
    ['a version that is no longer the current one', payrollImportRefusalFixtures.stale, 2],
    ['an import that is no longer a draft', payrollImportRefusalFixtures.notDraft, 2],
    ['an import someone has deleted', payrollImportRefusalFixtures.removed, 2],
    ['books that are busy', { status: 409, body: { code: EApiErrorCode.LedgerBusy } }, 1],
  ])(
    'after a posting refused for %s the import has been read %i time(s)',
    async (_case, refusal, read) => {
      server.use(
        http.post('*/payroll-imports/:id/post', () =>
          HttpResponse.json(refusal.body, { status: refusal.status }),
        ),
      );
      const { reads } = await renderProbe();

      press('post');

      await expectSettled('error');
      await waitFor(() => expect(reads.detail).toBe(read));
      expect(reads.list).toBe(read);
    },
  );

  it('reads the import at once after "Đã kiểm, bỏ dấu" with no answer: it has no dialog', async () => {
    server.use(
      http.post('*/payroll-imports/:id/entries/:entryId/dismiss-mark', () => HttpResponse.error()),
    );
    const { reads } = await renderProbe();

    press('dismiss');

    await expectSettled('error');
    await waitFor(() => expect(reads.detail).toBe(2));
  });

  it('sends everything under one key for as long as the dialog is open, and the next time under another', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post('*/payroll-imports', ({ request }) => {
        keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
        // The first upload was carried out or not: its answer never arrived.
        return keys.length < 2
          ? HttpResponse.json({}, { status: 504 })
          : HttpResponse.json(payrollImportFixture, { status: 201 });
      }),
    );
    const { unmount } = await renderProbe();

    press('import');
    await waitFor(() => expect(keys).toHaveLength(1));
    await expectSettled('error');
    press('import');
    await waitFor(() => expect(keys).toHaveLength(2));
    await expectSettled('success');
    press('import corrected');
    await waitFor(() => expect(keys).toHaveLength(3));
    await expectSettled('success');
    unmount();
    await renderProbe();
    press('import corrected');
    await waitFor(() => expect(keys).toHaveLength(4));

    const [first, again, anotherFile, nextTime] = keys;
    expect(first).toBeTruthy();
    expect([again, anotherFile]).toEqual([first, first]);
    expect(nextTime).not.toBe(first);
  });
});

const EntriesProbe = () => {
  const [shown, setShown] = useState({ id, page: 1 });
  const entries = usePayrollImportEntriesQuery(shown.id, { page: shown.page });
  const count = entries.data ? `${entries.data.items.length} entries` : 'no entries';
  return (
    <>
      <button onClick={() => setShown({ id, page: 2 })} type="button">
        next page
      </button>
      <button onClick={() => setShown({ id: postedId, page: 1 })} type="button">
        other import
      </button>
      <p role="status">{entries.isPlaceholderData ? `${count} kept` : count}</p>
    </>
  );
};

describe('usePayrollImportEntriesQuery', () => {
  it('keeps the page on screen while the next one loads, but never under another import', async () => {
    renderWithProviders(<EntriesProbe />);
    const status = screen.getByRole('status');
    await waitFor(() => expect(status).toHaveTextContent(/^16 entries$/));

    press('next page');
    expect(status).toHaveTextContent(/^16 entries kept$/);
    await waitFor(() => expect(status).toHaveTextContent(/^16 entries$/));

    press('other import');
    expect(status).toHaveTextContent(/^no entries$/);
    await waitFor(() => expect(status).toHaveTextContent(/^18 entries$/));
  });
});
