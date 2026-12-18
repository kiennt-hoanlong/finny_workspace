import { EJournalRevisionKind } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  cancelledJournalEntryDetailFixture,
  journalRevisionDetailFixture,
  journalRevisionsFixture,
  orbisJournalEntryDetailFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { EntryRevisionsCard } from './entry-revisions-card';

import type { IJournalEntryDetail } from '@finny/shared';

stubModalDialogs();

const REVISIONS_URL = '*/journal-entries/:id/revisions';
const amended: IJournalEntryDetail = { ...orbisJournalEntryDetailFixture, revisionCount: 1 };
const [revision] = journalRevisionsFixture;

const renderCard = (entry: IJournalEntryDetail = amended) =>
  renderWithProviders(<EntryRevisionsCard entry={entry} />, { locale: 'vi' });

describe('EntryRevisionsCard', () => {
  it('is not shown, and reads nothing, for an entry never changed', () => {
    let read = 0;
    server.use(
      http.get(REVISIONS_URL, () => {
        read += 1;
        return HttpResponse.json([]);
      }),
    );
    renderCard({ ...amended, revisionCount: 0 });

    expect(screen.queryByRole('region', { name: 'Lịch sử sửa' })).not.toBeInTheDocument();
    expect(read).toBe(0);
  });

  it('lists each change with who, when and why (QT-29, P6-T03-S14)', async () => {
    renderCard();

    const card = screen.getByRole('region', { name: 'Lịch sử sửa' });
    const row = (await within(card).findAllByRole('row'))[1];
    expect(row).toHaveTextContent('Sửa');
    expect(row).toHaveTextContent('Lê Minh Châu');
    expect(row).toHaveTextContent(revision?.reason ?? '');
  });

  it('opens the entry before and after the change', async () => {
    renderCard();

    await userEvent.click(await screen.findByRole('button', { name: 'Xem bản chụp lần 1' }));

    const dialog = await screen.findByRole('dialog', { name: 'Bản chụp lần sửa 1' });
    const before = await within(dialog).findByRole('region', { name: 'Bản trước' });
    const after = within(dialog).getByRole('region', { name: 'Bản sau' });
    expect(before).toHaveTextContent(journalRevisionDetailFixture.before.description);
    expect(after).toHaveTextContent(journalRevisionDetailFixture.after?.description ?? '');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists the cancellation of an entry never amended', async () => {
    server.use(
      http.get(REVISIONS_URL, () =>
        HttpResponse.json([{ ...revision, kind: EJournalRevisionKind.Cancel }]),
      ),
    );
    renderCard({ ...cancelledJournalEntryDetailFixture, revisionCount: 0 });

    const card = screen.getByRole('region', { name: 'Lịch sử sửa' });
    const row = (await within(card).findAllByRole('row'))[1];
    expect(row).toHaveTextContent('Hủy');
  });

  it('says a cancellation has no after', async () => {
    const cancelled = { ...journalRevisionDetailFixture, kind: EJournalRevisionKind.Cancel };
    server.use(
      http.get(REVISIONS_URL, () =>
        HttpResponse.json([{ ...revision, kind: EJournalRevisionKind.Cancel }]),
      ),
      http.get(`${REVISIONS_URL}/:revisionNo`, () =>
        HttpResponse.json({ ...cancelled, after: null }),
      ),
    );
    renderCard();

    await userEvent.click(await screen.findByRole('button', { name: 'Xem bản chụp lần 1' }));

    const dialog = await screen.findByRole('dialog', { name: 'Bản chụp lần sửa 1' });
    expect(
      await within(dialog).findByText('Bút toán đã bị hủy nên không có bản sau.'),
    ).toBeVisible();
    expect(within(dialog).queryByRole('region', { name: 'Bản sau' })).not.toBeInTheDocument();
  });
});
