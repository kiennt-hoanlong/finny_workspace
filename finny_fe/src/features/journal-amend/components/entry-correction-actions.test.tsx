import {
  EApiErrorCode,
  EJournalBlockerCode,
  EJournalEntryAction,
  EJournalEntryCopyKind,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { copyJournalEntryPath, journalEntryAmendPath, journalEntryPath } from '@/features/journal';
import {
  journalAmendBlockerFixtures,
  journalAmendCheckFixture,
  journalAmendRefusalFixtures,
  lockedJournalAmendCheckFixture,
  orbisJournalEntryDetailFixture,
  pendingReversalAmendCheckFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { EntryCorrectionActions } from './entry-correction-actions';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';

stubModalDialogs();

const entry = orbisJournalEntryDetailFixture;

/** Answers route 3.1, and tells which versions of the entry it was asked about. */
const answerCheck = (check: IJournalAmendCheck) => {
  const versions: (string | null)[] = [];
  server.use(
    http.get('*/journal-entries/:id/amend-check', ({ request }) => {
      versions.push(new URL(request.url).searchParams.get('version'));
      return HttpResponse.json(check);
    }),
  );
  return { versions };
};

const renderActions = (shown: IJournalEntryDetail = entry) =>
  renderWithProviders(<EntryCorrectionActions entry={shown} />, {
    locale: 'vi',
    route: journalEntryPath(shown.id),
  });

describe('EntryCorrectionActions', () => {
  it('shows the three corrections a posted entry allows, "Sửa" last, and asks nothing yet', () => {
    const check = answerCheck(journalAmendCheckFixture);
    renderActions();

    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names).toEqual(['Ghi đảo (quy định bắt buộc)', 'Hủy bút toán', 'Sửa']);
    expect(screen.queryByRole('link', { name: 'Lập lại bút toán đúng' })).toBeNull();
    expect(check.versions).toEqual([]);
  });

  it('shows none of them when the server allows none', () => {
    renderActions({ ...entry, allowedActions: [EJournalEntryAction.Duplicate] });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('asks the server when "Sửa" is pressed, then opens its page', async () => {
    const check = answerCheck(journalAmendCheckFixture);
    const { router } = renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(journalEntryAmendPath(entry.id)),
    );
    expect(check.versions).toEqual([String(entry.version)]);
  });

  it('opens the dialog of "Ghi đảo" on the page of the entry (UC 4.5, luồng ghi đảo)', async () => {
    const check = answerCheck(journalAmendCheckFixture);
    const { router } = renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Ghi đảo (quy định bắt buộc)' }));

    expect(
      await screen.findByRole('dialog', { name: 'Ghi đảo bút toán BT-2027-00005' }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe(journalEntryPath(entry.id));
    expect(check.versions).toEqual([String(entry.version)]);
  });

  it('says why "Sửa" cannot be done in a locked period, and closes on "Đóng" (UC 4.5, 1b)', async () => {
    answerCheck(lockedJournalAmendCheckFixture);
    const { router } = renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));

    const dialog = await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' });
    expect(dialog).toHaveTextContent(
      'Kỳ 01/2027 đã khóa nên không sửa được bút toán. Hãy nhờ Kế toán trưởng mở lại kỳ rồi sửa',
    );
    expect(router.state.location.pathname).toBe(journalEntryPath(entry.id));

    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leads to a draft reversal left from before v0.4.0', async () => {
    answerCheck(pendingReversalAmendCheckFixture);
    renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Ghi đảo (quy định bắt buộc)' }));

    const dialog = await screen.findByRole('dialog', { name: 'Chưa ghi đảo được bút toán' });
    expect(dialog).toHaveTextContent(
      'BT-2027-00005 còn một bút toán đảo Nháp lập từ trước. Hãy xóa bút toán đảo Nháp đó rồi ghi đảo lại',
    );
    expect(within(dialog).getByRole('link', { name: 'Mở bút toán đảo Nháp' })).toHaveAttribute(
      'href',
      journalEntryPath('je-2027-00006'),
    );
  });

  it('says each reason on a line of its own (UC 4.5, 1c, 1f)', async () => {
    answerCheck({
      ...journalAmendCheckFixture,
      reverse: {
        allowed: false,
        blockers: [
          {
            ...journalAmendBlockerFixtures.periodLocked,
            code: EJournalBlockerCode.FinancialStatementsIssued,
            params: { fiscalYear: 2026 },
          },
          journalAmendBlockerFixtures.reversalYearHasNoOpenPeriod,
        ],
      },
    });
    renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Ghi đảo (quy định bắt buộc)' }));

    const dialog = await screen.findByRole('dialog', { name: 'Chưa ghi đảo được bút toán' });
    expect(within(dialog).getByText(/^Năm 2026 đã phát hành báo cáo tài chính/)).toBeVisible();
    expect(
      within(dialog).getByText(
        'Năm 2026 không còn kỳ đang mở. Hãy nhờ Kế toán trưởng mở lại kỳ 12/2026',
      ),
    ).toBeVisible();
  });

  it.each([
    [
      'someone else',
      journalAmendRefusalFixtures.changed,
      'Bút toán BT-2027-00005 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:10 20/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the user in another tab',
      journalAmendRefusalFixtures.changedByYou,
      'Bạn vừa đổi bút toán BT-2027-00005 ở thẻ trình duyệt khác lúc 10:10 20/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
  ])('says %s changed the entry first, and opens nothing (4b)', async (_who, refusal, text) => {
    const { status, body } = refusal;
    server.use(
      http.get('*/journal-entries/:id/amend-check', () => HttpResponse.json(body, { status })),
    );
    const { router } = renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));

    const dialog = await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' });
    expect(dialog).toHaveTextContent(text);
    expect(router.state.location.pathname).toBe(journalEntryPath(entry.id));
  });

  it('opens the form filled from a reversed entry on "Lập lại bút toán đúng"', () => {
    renderActions({ ...entry, allowedActions: [EJournalEntryAction.Redo] });

    expect(screen.getByRole('link', { name: 'Lập lại bút toán đúng' })).toHaveAttribute(
      'href',
      copyJournalEntryPath(entry.id, EJournalEntryCopyKind.Redo),
    );
  });
});

describe('EntryCorrectionActions, "Hủy bút toán"', () => {
  const openCancel = async () => {
    answerCheck(journalAmendCheckFixture);
    renderActions();
    await userEvent.click(screen.getByRole('button', { name: 'Hủy bút toán' }));
    return screen.findByRole('dialog', { name: 'Hủy bút toán' });
  };

  it('warns with the number of the entry, and sends nothing without a reason (Figma 1475:218634)', async () => {
    let sent = 0;
    server.use(
      http.post('*/journal-entries/:id/cancel', () => {
        sent += 1;
        return HttpResponse.json(entry);
      }),
    );
    const dialog = await openCancel();
    expect(dialog).toHaveTextContent(
      'Bút toán BT-2027-00005 sẽ bị hủy, giữ số và không thể hiện trên sổ. Thao tác này không hoàn tác được.',
    );

    await userEvent.type(within(dialog).getByLabelText('Lý do'), '   ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    expect(
      await within(dialog).findByText('Bạn chưa nhập lý do hủy. Hãy nhập lý do rồi xác nhận hủy'),
    ).toBeVisible();
    expect(within(dialog).getByLabelText('Lý do')).toHaveAttribute('aria-invalid', 'true');
    expect(sent).toBe(0);
  });

  it('cancels with the version read and the reason given, then says so', async () => {
    let body: unknown = null;
    server.use(
      http.post('*/journal-entries/:id/cancel', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(entry);
      }),
    );
    const dialog = await openCancel();

    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Ghi trùng chứng từ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    expect(await screen.findByText('Đã hủy bút toán BT-2027-00005')).toBeVisible();
    expect(body).toEqual({ version: entry.version, reason: 'Ghi trùng chứng từ' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes on "Không" and sends nothing', async () => {
    const dialog = await openCancel();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('turns into the lock box when the period was locked after the check', async () => {
    const { status, body } = journalAmendRefusalFixtures.amendBlocked;
    server.use(
      http.post('*/journal-entries/:id/cancel', () => HttpResponse.json(body, { status })),
    );
    const dialog = await openCancel();

    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Ghi trùng chứng từ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    const lock = await screen.findByRole('dialog', { name: 'Chưa hủy được bút toán' });
    expect(lock).toHaveTextContent('Kỳ 01/2027 đã khóa nên không hủy được bút toán.');
    expect(lock).toHaveTextContent('mở lại kỳ rồi hủy');
    expect(screen.queryByRole('dialog', { name: 'Hủy bút toán' })).toBeNull();
  });

  it.each([
    [
      'someone changed the entry first (4b)',
      journalAmendRefusalFixtures.changed,
      'Bút toán BT-2027-00005 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:10 20/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the write failed half-way (5a)',
      { status: 500, body: { code: EApiErrorCode.Internal } },
      'Hủy bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])('keeps the dialog open with the reason when %s', async (_case, refusal, text) => {
    const { status, body } = refusal;
    server.use(
      http.post('*/journal-entries/:id/cancel', () => HttpResponse.json(body, { status })),
    );
    const dialog = await openCancel();

    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Ghi trùng chứng từ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    expect(await within(dialog).findByText(text)).toBeVisible();
    expect(within(dialog).getByLabelText('Lý do')).toHaveValue('Ghi trùng chứng từ');
  });
});
