import { EJournalEntryAction, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { journalEntryPath, journalEntryReversePath } from '@/features/journal';
import {
  expectDayRefused,
  journalAmendCheckFixture,
  journalAmendRefusalFixtures,
  nextDocumentNumberFixture,
  orbisJournalEntryDetailFixture,
  pendingReversalAmendCheckFixture,
  renderWithProviders,
  retypeDay,
  reversedJournalEntryFixture,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { ReversalForm } from './reversal-form';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';
import type { JsonBodyType } from 'msw';

stubModalDialogs();

const entry = orbisJournalEntryDetailFixture;
const BASIS = 'Biên bản thanh lý hợp đồng tư vấn với Orbis';
const REVERSAL_URL = '*/journal-entries/:id/reversal';

const renderForm = (
  shown: IJournalEntryDetail = entry,
  check: IJournalAmendCheck = journalAmendCheckFixture,
) =>
  renderWithProviders(<ReversalForm check={check} entry={shown} />, {
    locale: 'vi',
    route: journalEntryReversePath(shown.id),
  });

const nth = <T,>(items: readonly T[], index: number): T => {
  const item = items[index];
  if (item === undefined) throw new Error(`No item at ${index}`);
  return item;
};

const cellsOf = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const fillAndSend = async () => {
  await userEvent.type(screen.getByLabelText('Căn cứ quy định'), BASIS);
  await userEvent.upload(
    screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
    new File(['%PDF'], 'bien-ban-thanh-ly-orbis.pdf'),
  );
  await screen.findByRole('button', { name: /^Bỏ tệp/ });
  await userEvent.click(screen.getByRole('button', { name: 'Ghi sổ bút toán đảo' }));
};

const answerReversal = (status: number, body: JsonBodyType) => {
  server.use(http.post(REVERSAL_URL, () => HttpResponse.json(body, { status })));
};

describe('ReversalForm', () => {
  it('shows the reversal as it will be written, its sides swapped, debits first (Figma 738:43414)', () => {
    renderForm();

    expect(screen.getByRole('heading', { name: 'Đảo bút toán BT-2027-00005' })).toBeVisible();
    expect(screen.getByText('Bút toán đảo dự kiến, các dòng chỉ để xem')).toBeVisible();
    expect(screen.getByLabelText('Bút toán gốc')).toHaveValue('BT-2027-00005');
    expect(screen.getByLabelText('Diễn giải')).toHaveValue(
      journalAmendCheckFixture.reversalDescription,
    );
    expect(screen.getByLabelText('Lý do')).toHaveValue('Quy định bắt buộc phải đảo');
    expect(screen.queryByLabelText('Số chứng từ')).toBeNull();

    const rows = within(nth(screen.getAllByRole('table'), 0)).getAllByRole('row');
    expect(cellsOf(nth(rows, 1)).slice(0, 4)).toEqual(['1', '5113', '100.000.000', '']);
    expect(cellsOf(nth(rows, 2)).slice(0, 4)).toEqual(['2', '33311', '10.000.000', '']);
    expect(cellsOf(nth(rows, 3)).slice(0, 4)).toEqual(['3', '131', '', '110.000.000']);
    expect(screen.getByLabelText('Bút toán gốc')).toHaveAttribute('readonly');
  });

  it('sends nothing without the basis and its file, and says what is missing', async () => {
    let sent = 0;
    server.use(
      http.post(REVERSAL_URL, () => {
        sent += 1;
        return HttpResponse.json(reversedJournalEntryFixture, { status: 201 });
      }),
    );
    renderForm();

    await userEvent.clear(screen.getByLabelText('Ngày hạch toán'));
    await userEvent.click(screen.getByRole('button', { name: 'Ghi sổ bút toán đảo' }));

    expect(
      await screen.findByText('Chưa nhập Ngày hạch toán. Hãy nhập Ngày hạch toán'),
    ).toBeVisible();
    expect(
      await screen.findByText('Chưa nhập Căn cứ quy định. Hãy nhập Căn cứ quy định'),
    ).toBeVisible();
    expect(
      screen.getByText('Bạn chưa đính kèm tệp căn cứ. Hãy chọn tệp rồi bấm Ghi sổ bút toán đảo'),
    ).toBeVisible();
    expect(sent).toBe(0);
  });

  it('posts the reversal once, then goes back to the original with a toast', async () => {
    const requests: { body: unknown; key: string | null }[] = [];
    server.use(
      http.post(REVERSAL_URL, async ({ request }) => {
        requests.push({
          body: await request.json(),
          key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
        });
        return HttpResponse.json(reversedJournalEntryFixture, { status: 201 });
      }),
    );
    const { router } = renderForm();

    await fillAndSend();

    expect(
      await screen.findByText('Đã đảo bút toán BT-2027-00005 bằng bút toán BT-2027-00006'),
    ).toBeVisible();
    await waitFor(() => expect(router.state.location.pathname).toBe(journalEntryPath(entry.id)));
    expect(requests).toHaveLength(1);
    expect(requests[0]?.key).toBeTruthy();
    expect(requests[0]?.body).toEqual({
      version: entry.version,
      postingDate: expect.stringMatching(/^2027-01-/),
      reversalBasis: BASIS,
      basisFileIds: ['sf-1'],
    });
  });

  it('opens the draft reversal when it was made but not posted', async () => {
    const postResult = { posted: false, code: null, issues: [] };
    answerReversal(201, { ...reversedJournalEntryFixture, postResult });
    const { router } = renderForm();

    await fillAndSend();

    expect(
      await screen.findByText(
        'Đã lập bút toán đảo nhưng chưa ghi sổ được. Hãy sửa bút toán đảo rồi ghi sổ, hoặc xóa nó',
      ),
    ).toBeVisible();
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        journalEntryPath(reversedJournalEntryFixture.entry.id),
      ),
    );
    expect(router.state.location.state).toEqual({
      entryOutcome: { issues: [], notices: [], postResult },
    });
  });

  it('says under the box what the server refused', async () => {
    const { status, body } = journalAmendRefusalFixtures.basisFilesMissing;
    answerReversal(status, body);
    renderForm();

    await fillAndSend();

    expect(
      await screen.findByText(
        'Bạn chưa đính kèm tệp căn cứ. Hãy chọn tệp rồi bấm Ghi sổ bút toán đảo',
      ),
    ).toBeVisible();
  });

  it('says a posting date in a period not open under the date (JOURNAL_ENTRY_INVALID)', async () => {
    const { status, body } = journalAmendRefusalFixtures.reversalDateNotOpen;
    answerReversal(status, body);
    renderForm();

    await fillAndSend();

    expect(await screen.findByLabelText('Ngày hạch toán')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/12\/2026/)).toBeVisible();
  });

  it('leads to the reversal made already (JOURNAL_ENTRY_REVERSAL_EXISTS)', async () => {
    const { status, body } = journalAmendRefusalFixtures.reversalExists;
    answerReversal(status, body);
    renderForm();

    await fillAndSend();

    expect(await screen.findByRole('link', { name: 'Mở bút toán đảo' })).toHaveAttribute(
      'href',
      journalEntryPath(reversedJournalEntryFixture.entry.id),
    );
  });

  it('says in the lock box that the period was locked meanwhile, then goes back', async () => {
    const { status, body } = journalAmendRefusalFixtures.reversalYearLocked;
    answerReversal(status, body);
    const { router } = renderForm();

    await fillAndSend();

    const dialog = await screen.findByRole('dialog', { name: 'Chưa ghi đảo được bút toán' });
    expect(dialog).toHaveTextContent('Năm 2026 không còn kỳ đang mở.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(journalEntryPath(entry.id)));
  });

  it('asks the document number when no numbering rule is in force on the date (M-19)', async () => {
    server.use(
      http.get('*/journal-entries/next-document-number', () =>
        HttpResponse.json({ ...nextDocumentNumberFixture, number: null }),
      ),
    );
    renderForm();

    const box = await screen.findByLabelText('Số chứng từ');
    await fillAndSend();

    expect(
      await screen.findByText(
        'Ngày này chưa có quy tắc đánh số. Hãy nhập số chứng từ rồi bấm Ghi sổ bút toán đảo',
      ),
    ).toBeVisible();
    expect(box).toBeVisible();
  });

  it('says why in the lock box when the entry may not be reversed, then goes back', async () => {
    const { router } = renderForm(entry, pendingReversalAmendCheckFixture);

    const dialog = await screen.findByRole('dialog', { name: 'Chưa ghi đảo được bút toán' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(journalEntryPath(entry.id)));
  });

  it('goes back to the entry when the server no longer allows a reversal', async () => {
    const { router } = renderForm({ ...entry, allowedActions: [EJournalEntryAction.Duplicate] });

    await waitFor(() => expect(router.state.location.pathname).toBe(journalEntryPath(entry.id)));
  });

  it('FIN-02 US-02 R55 refuses a posting date that does not exist, asking no number for it', async () => {
    const sent: unknown[] = [];
    const asked: string[] = [];
    server.use(
      http.post(REVERSAL_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(reversedJournalEntryFixture, { status: 201 });
      }),
      http.get('*/journal-entries/next-document-number', ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('documentDate') ?? '');
        return HttpResponse.json(nextDocumentNumberFixture);
      }),
    );
    renderForm();
    const postingDate = screen.getByLabelText('Ngày hạch toán');
    await retypeDay(postingDate, '31/06/2027');
    await fillAndSend();

    await expectDayRefused(postingDate, 'Ngày hạch toán', '31/06/2027');
    expect(screen.queryByText(/Chưa nhập Ngày hạch toán/)).not.toBeInTheDocument();
    expect(sent).toEqual([]);
    expect(asked.filter((day) => day.includes('/'))).toEqual([]);
  });
});
