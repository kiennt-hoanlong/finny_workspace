import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalEntryCopyFixture,
  makeAccount,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { NewEntryForm } from './new-entry-form';

import type { ICreateJournalEntryInput } from '@finny/shared';

const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí', requiresDepartment: false }),
  makeAccount({ id: 'acc-1121', code: '1121', name: 'Tiền gửi', requiresExpenseItem: false }),
];

const renderCopy = () => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    {
      locale: 'vi',
      route: '/ledger/entries/new',
      searchParams: `?copyFrom=${journalEntryCopyFixture.copiedFromEntryId}&copyKind=DUPLICATE`,
    },
  );
  return sent;
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('NewEntryForm filled from another entry', () => {
  it('opens with the lines of the copy, and saves it as a copy of that entry', async () => {
    const sent = renderCopy();

    const table = await screen.findByRole('table', { name: 'Các dòng Nợ Có' });
    expect(within(table).getByText('6427')).toBeInTheDocument();
    expect(within(table).getByText('1121')).toBeInTheDocument();
    expect(screen.getByText('Chênh lệch Nợ Có: 0')).toBeInTheDocument();
    expect(sent).toHaveLength(0);

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      copiedFromEntryId: journalEntryCopyFixture.copiedFromEntryId,
      copyKind: 'DUPLICATE',
      postingDate: '2027-02-12',
      lines: [
        { accountId: 'acc-6427', debit: 30_000_000, credit: 0 },
        { accountId: 'acc-1121', debit: 0, credit: 30_000_000, fundSourceId: 'fs-vcb' },
      ],
    });
  });
});
