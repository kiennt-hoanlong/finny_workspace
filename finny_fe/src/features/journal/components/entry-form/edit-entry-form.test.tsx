import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalEntryAction,
  EJournalEntryKind,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalEntryDetailFixture,
  makeAccount,
  postedJournalEntryDetailFixture,
  postedJournalEntryFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { journalEntryKeys } from '../../queries';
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

  it('leads to the entry it saved and posted, though it reads it posted before the save is done', async () => {
    const { router } = renderDraft();
    let read = journalEntryDetailFixture;
    server.use(
      http.get('*/journal-entries/:id', () => HttpResponse.json(read)),
      http.put('*/journal-entries/:id', () => {
        read = postedJournalEntryDetailFixture;
        return HttpResponse.json({
          ...savedJournalEntryFixture,
          entry: postedJournalEntryFixture,
          postResult: { posted: true, code: null, issues: [] },
        });
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Lưu và ghi sổ' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/ledger/entries/${postedJournalEntryFixture.id}`,
      ),
    );
    expect(screen.queryByText('Không sửa được bút toán này')).not.toBeInTheDocument();
  });

  it('refuses to write over a change made since the form was filled, and keeps what is typed', async () => {
    const { sent, queryClient } = renderDraft();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.clear(description);
    await userEvent.type(description, 'Thuê văn phòng quý 1');

    // Someone else saves the draft, and the page reads it again on its own.
    const changed = {
      ...journalEntryDetailFixture,
      version: journalEntryDetailFixture.version + 1,
      description: 'Người khác sửa',
    };
    const reads = vi.fn();
    server.use(
      http.get('*/journal-entries/:id', () => {
        reads();
        return HttpResponse.json(changed);
      }),
      http.put('*/journal-entries/:id', async ({ request }) => {
        sent.push((await request.json()) as IUpdateJournalEntryInput);
        return HttpResponse.json({ code: EApiErrorCode.JournalEntryStale }, { status: 409 });
      }),
    );
    await queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
    expect(reads).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText('Bút toán vừa được người khác sửa. Hãy tải lại rồi sửa'),
    ).toBeInTheDocument();
    expect(sent).toEqual([
      expect.objectContaining({
        version: journalEntryDetailFixture.version,
        description: 'Thuê văn phòng quý 1',
      }),
    ]);
    expect(description).toHaveValue('Thuê văn phòng quý 1');
  });

  it('keeps the form when reading the draft again fails', async () => {
    const { queryClient } = renderDraft();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.type(description, ' và 2');

    server.use(http.get('*/journal-entries/:id', () => new HttpResponse(null, { status: 503 })));
    await queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });

    expect(screen.queryByText('failed')).not.toBeInTheDocument();
    expect(description).toHaveValue(`${journalEntryDetailFixture.description} và 2`);
  });

  it('does not open an entry that is no longer a draft', async () => {
    renderDraft(postedJournalEntryDetailFixture);

    expect(await screen.findByText('Không sửa được bút toán này')).toBeInTheDocument();
    expect(
      screen.getByText(
        `Bút toán đã được ghi sổ với số ${postedJournalEntryDetailFixture.entryNumber ?? ''}. Mở bút toán để xem.`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở bút toán' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).not.toBeInTheDocument();
  });

  it('says what is left to do with a reversal kept as a draft from before v0.4.0', async () => {
    renderDraft({
      ...journalEntryDetailFixture,
      kind: EJournalEntryKind.Reversal,
      allowedActions: [EJournalEntryAction.DeleteDraft],
    });

    expect(
      await screen.findByText(
        'Đây là bút toán đảo Nháp lập từ trước, chỉ xem và xóa được. Mở bút toán để xóa rồi ghi đảo lại bút toán gốc.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).not.toBeInTheDocument();
  });
});
