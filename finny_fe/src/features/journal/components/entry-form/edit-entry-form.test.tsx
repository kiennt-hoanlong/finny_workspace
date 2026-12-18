import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalEntryDetailFixture,
  makeAccount,
  postedJournalEntryDetailFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { EditEntryForm } from './edit-entry-form';

import type { IJournalEntryDetail, IUpdateJournalEntryInput } from '@finny/shared';

const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí', requiresDepartment: false }),
  makeAccount({ id: 'acc-1121', code: '1121', name: 'Tiền gửi', requiresExpenseItem: false }),
];

const renderDraft = (entry: IJournalEntryDetail = journalEntryDetailFixture) => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Update, EPermissionAction.Post].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const sent: IUpdateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/journal-entries/:id', () => HttpResponse.json(entry)),
    http.put('*/journal-entries/:id', async ({ request }) => {
      sent.push((await request.json()) as IUpdateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture);
    }),
  );
  const result = renderWithProviders(
    <EditEntryForm
      entryId={journalEntryDetailFixture.id}
      loading={<p>loading form</p>}
      renderError={() => <p>failed</p>}
    />,
    { locale: 'vi', route: `/ledger/entries/${journalEntryDetailFixture.id}/edit` },
  );
  return { sent, ...result };
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('EditEntryForm', () => {
  it('opens the draft as saved, and saves it in place with the version it read', async () => {
    const { sent, router } = renderDraft();

    const table = await screen.findByRole('table', { name: 'Các dòng Nợ Có' });
    expect(within(table).getByText('6427')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Diễn giải' })).toHaveValue(
      journalEntryDetailFixture.description,
    );
    expect(screen.getByRole('link', { name: 'Hủy' })).toHaveAttribute(
      'href',
      `/ledger/entries/${journalEntryDetailFixture.id}`,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      version: journalEntryDetailFixture.version,
      lines: [
        { id: 'jl-1', accountId: 'acc-6427' },
        { id: 'jl-2', accountId: 'acc-1121' },
      ],
    });
    expect(sent[0]).not.toHaveProperty('post');
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/ledger/entries/${savedJournalEntryFixture.entry.id}`,
      ),
    );
  });

  it('does not open an entry that is no longer a draft', async () => {
    renderDraft(postedJournalEntryDetailFixture);

    expect(await screen.findByText('Không sửa được bút toán này')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở bút toán' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).not.toBeInTheDocument();
  });
});
