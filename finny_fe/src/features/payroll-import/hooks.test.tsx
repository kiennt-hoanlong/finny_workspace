import { useState } from 'react';

import { EApiErrorCode, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useAccountingOverviewQuery } from '@/features/journal';
import {
  accountingOverviewFixture,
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
  usePayrollImportEntriesQuery,
  usePayrollImportQuery,
  usePayrollImportsQuery,
  usePostPayrollImportMutation,
} from './hooks';

const { id } = payrollImportDraftDetailFixture;
const postedId = payrollImportPostedDetailFixture.id;
const septemberFile = new File(['PK'], 'bang-luong-09-2026.xlsx');
const correctedFile = new File(['PK'], 'bang-luong-09-2026-sua.xlsx');

/** A page that shows the list, one import and the "Kế toán" figures, and can do every write. */
const ImportProbe = () => {
  const list = usePayrollImportsQuery({});
  const detail = usePayrollImportQuery(id);
  const overview = useAccountingOverviewQuery();
  const create = useCreatePayrollImportMutation();
  const post = usePostPayrollImportMutation();
  const cancel = useCancelPayrollImportMutation();
  const remove = useDeletePayrollImportMutation();
  const isReady = list.isSuccess && detail.isSuccess && overview.isSuccess;
  const actions = {
    import: () => create.mutate({ salaryMonth: '2026-09', file: septemberFile }),
    'import corrected': () => create.mutate({ salaryMonth: '2026-09', file: correctedFile }),
    post: () => post.mutate({ id, version: 1 }),
    cancel: () => cancel.mutate({ id, version: 2, reason: 'Nhập nhầm tháng' }),
    delete: () => remove.mutate({ id, version: 1 }),
  };
  const statuses = [create.status, post.status, cancel.status, remove.status];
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
  renderWithProviders(<ImportProbe />);
  expect(await screen.findByText('ready')).toBeInTheDocument();
  expect(reads).toEqual({ list: 1, detail: 1, overview: 1 });
  return reads;
};

const expectSettled = async (outcome: 'success' | 'error') =>
  waitFor(() => {
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(outcome);
    expect(status).not.toHaveTextContent('pending');
  });

describe('payroll import hooks', () => {
  it.each(['import', 'post', 'cancel'])(
    'after "%s" reads the list, the import and the figures of the "Kế toán" page again',
    async (action) => {
      const reads = await renderProbe();

      press(action);

      await waitFor(() => expect(reads).toEqual({ list: 2, detail: 2, overview: 2 }));
      await expectSettled('success');
    },
  );

  it('after a delete reads the list and the figures again, but not the import that is gone', async () => {
    const reads = await renderProbe();

    press('delete');

    await waitFor(() => expect(reads).toMatchObject({ list: 2, overview: 2 }));
    await expectSettled('success');
    expect(reads.detail).toBe(1);
  });

  it.each([
    ['a version that is no longer the current one', payrollImportRefusalFixtures.stale, 2],
    ['an import that is no longer a draft', payrollImportRefusalFixtures.notDraft, 2],
    ['books that are busy', { status: 409, body: { code: EApiErrorCode.LedgerBusy } }, 1],
  ])(
    'after a posting refused for %s the import has been read %i time(s)',
    async (_case, refusal, read) => {
      server.use(
        http.post('*/payroll-imports/:id/post', () =>
          HttpResponse.json(refusal.body, { status: refusal.status }),
        ),
      );
      const reads = await renderProbe();

      press('post');

      await expectSettled('error');
      await waitFor(() => expect(reads.detail).toBe(read));
      expect(reads.list).toBe(read);
    },
  );

  it('sends a month and a file again under the same key, and another file under another', async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.post('*/payroll-imports', ({ request }) => {
        keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
        // The first two uploads were carried out or not: their answers never arrived.
        return keys.length < 3
          ? HttpResponse.json({}, { status: 504 })
          : HttpResponse.json(payrollImportFixture, { status: 201 });
      }),
    );
    await renderProbe();

    press('import');
    await waitFor(() => expect(keys).toHaveLength(1));
    await expectSettled('error');
    press('import');
    await waitFor(() => expect(keys).toHaveLength(2));
    await expectSettled('error');
    press('import corrected');
    await waitFor(() => expect(keys).toHaveLength(3));
    await expectSettled('success');
    press('import corrected');
    await waitFor(() => expect(keys).toHaveLength(4));

    const [first, again, corrected, next] = keys;
    expect(first).toBeTruthy();
    expect(again).toBe(first);
    expect(corrected).not.toBe(first);
    // The import was made: the same file once more would be another one.
    expect(next).not.toBe(corrected);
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
