import {
  EApiErrorCode,
  EJournalBlockerCode,
  EJournalEntryAction,
  EJournalEntryCopyKind,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { copyJournalEntryPath, journalEntryAmendPath, journalEntryPath } from '@/features/journal';
import {
  journalAmendBlockerFixtures,
  journalAmendCheckFixture,
  journalAmendRefusalFixtures,
  lockedJournalAmendCheckFixture,
  orbisJournalEntryDetailFixture,
  orbisReversalDetailFixture,
  pendingReversalAmendCheckFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { EntryCorrectionActions } from './entry-correction-actions';

import type { IJournalAmendCheck, IJournalEntryDetail } from '@finny/shared';
import type { JsonBodyType } from 'msw';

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

  it('leads to the other pay of the month a cancelled reversal would double (UC 4.16, 2i)', async () => {
    answerCheck({
      ...journalAmendCheckFixture,
      cancel: { allowed: false, blockers: [journalAmendBlockerFixtures.originalPaidAgain] },
    });
    renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Hủy bút toán' }));

    const dialog = await screen.findByRole('dialog', { name: 'Chưa hủy được bút toán' });
    expect(dialog).toHaveTextContent('đã có lương tháng 07/2025 ở bút toán BT-2025-00004');
    expect(within(dialog).getByRole('link', { name: 'Mở bút toán BT-2025-00004' })).toHaveAttribute(
      'href',
      journalEntryPath('je-2025-00004'),
    );
  });

  it('says one reason when there are several, the one the server puts first (UC 4.5, 1b, 1c)', async () => {
    const { periodLocked } = journalAmendBlockerFixtures;
    const statementsIssued = {
      ...periodLocked,
      code: EJournalBlockerCode.FinancialStatementsIssued,
      params: { fiscalYear: 2027 },
    };
    answerCheck({
      ...journalAmendCheckFixture,
      amend: { allowed: false, blockers: [periodLocked, statementsIssued] },
    });
    renderActions();

    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));

    const dialog = await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' });
    expect(dialog).toHaveTextContent(/^Chưa sửa được bút toánKỳ 01\/2027 đã khóa/);
    expect(dialog).not.toHaveTextContent('đã phát hành báo cáo tài chính');
  });

  it('holds the buttons while the server is asked, and keeps the keyboard on the one pressed', async () => {
    let answer = (): void => undefined;
    let asked = 0;
    server.use(
      http.get('*/journal-entries/:id/amend-check', async () => {
        asked += 1;
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json(lockedJournalAmendCheckFixture);
      }),
    );
    renderActions();
    const button = screen.getByRole('button', { name: 'Sửa' });
    await userEvent.click(button);
    await waitFor(() => expect(asked).toBe(1));

    screen.getAllByRole('button').forEach((each) => {
      expect(each).toHaveAttribute('aria-disabled', 'true');
      fireEvent.click(each);
    });
    expect(button).toHaveFocus();

    answer();
    expect(await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' })).toBeVisible();
    expect(asked).toBe(1);
    expect(button).not.toHaveAttribute('aria-disabled');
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

describe('EntryCorrectionActions of a reversal (UC 4.5, 1d)', () => {
  const reversal = orbisReversalDetailFixture;

  it('asks before "Sửa" opens its page (Figma 1665:219445)', async () => {
    answerCheck(journalAmendCheckFixture);
    const { router } = renderActions(reversal);

    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));

    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });
    expect(dialog).toHaveTextContent(
      'BT-2027-00006 là bút toán đảo của BT-2027-00005. Bạn vẫn muốn sửa?',
    );
    expect(router.state.location.pathname).toBe(journalEntryPath(reversal.id));

    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn sửa' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(journalEntryAmendPath(reversal.id)),
    );
  });

  it('says on "Vẫn sửa" that someone changed it meanwhile, before anything is typed (4b)', async () => {
    const { status, body } = journalAmendRefusalFixtures.changed;
    const versions: (string | null)[] = [];
    server.use(
      http.get('*/journal-entries/:id/amend-check', ({ request }) => {
        versions.push(new URL(request.url).searchParams.get('version'));
        return versions.length === 1
          ? HttpResponse.json(journalAmendCheckFixture)
          : HttpResponse.json(body, { status });
      }),
    );
    const { router } = renderActions(reversal);
    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
    const reminder = await screen.findByRole('dialog', { name: 'Bút toán đảo' });

    await userEvent.click(within(reminder).getByRole('button', { name: 'Vẫn sửa' }));

    const refusal = await screen.findByRole('dialog', { name: 'Chưa sửa được bút toán' });
    expect(refusal).toHaveTextContent('đã được Lê Minh Châu, Kế toán trưởng, đổi lúc');
    expect(screen.getAllByRole('dialog')).toEqual([refusal]);
    expect(router.state.location.pathname).toBe(journalEntryPath(reversal.id));
    expect(versions).toEqual([String(reversal.version), String(reversal.version)]);
  });

  it('leaves it as it is on "Không"', async () => {
    answerCheck(journalAmendCheckFixture);
    const { router } = renderActions(reversal);
    await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });

    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe(journalEntryPath(reversal.id));
  });

  it('says which entry "Hủy bút toán" gives back, then cancels on "Vẫn hủy" (Figma 1818:448024)', async () => {
    const sent: unknown[] = [];
    answerCheck(journalAmendCheckFixture);
    server.use(
      http.post('*/journal-entries/:id/cancel', async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(reversal);
      }),
    );
    renderActions(reversal);

    await userEvent.click(screen.getByRole('button', { name: 'Hủy bút toán' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bút toán đảo' });
    expect(dialog).toHaveTextContent(
      'BT-2027-00006 là bút toán đảo của BT-2027-00005. Hủy thì BT-2027-00005 trở về Đã ghi sổ. Bạn vẫn muốn hủy?',
    );
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Đảo nhầm bút toán');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn hủy' }));

    expect(await screen.findByText('Đã hủy bút toán BT-2027-00006')).toBeVisible();
    expect(sent).toEqual([{ version: reversal.version, reason: 'Đảo nhầm bút toán' }]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says that the number of the original went to another entry since', async () => {
    const { originalNumberTaken } = journalAmendBlockerFixtures;
    answerCheck({
      ...journalAmendCheckFixture,
      cancel: { allowed: false, blockers: [originalNumberTaken] },
    });
    renderActions(reversal);

    await userEvent.click(screen.getByRole('button', { name: 'Hủy bút toán' }));

    expect(await screen.findByRole('dialog', { name: 'Chưa hủy được bút toán' })).toHaveTextContent(
      'Hãy hủy bút toán BT-2027-00009 rồi hủy lại bút toán đảo',
    );
  });
});

describe('EntryCorrectionActions, "Hủy bút toán"', () => {
  const answerRefusal = ({ status, body }: { status: number; body: JsonBodyType }) =>
    HttpResponse.json(body, { status });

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

    expect(await within(dialog).findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeVisible();
    expect(within(dialog).getByLabelText('Lý do')).toHaveAttribute('aria-invalid', 'true');
    expect(sent).toBe(0);
  });

  it('cuts a reason pasted past 1.000 characters, and sends none longer (MSG-CHUNG-20, 21)', async () => {
    let sent = 0;
    server.use(
      http.post('*/journal-entries/:id/cancel', () => {
        sent += 1;
        return HttpResponse.json(entry);
      }),
    );
    const dialog = await openCancel();
    const reason = within(dialog).getByLabelText('Lý do');

    await userEvent.click(reason);
    await userEvent.paste('a'.repeat(1200));

    expect(
      await within(dialog).findByText(
        'Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeVisible();
    expect(reason).toHaveValue('a'.repeat(1000));

    // Past what the box takes, as a script would put it there.
    fireEvent.change(reason, { target: { value: 'a'.repeat(1001) } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    expect(await within(dialog).findByText('Lý do tối đa 1.000 ký tự. Hãy rút gọn')).toBeVisible();
    expect(reason).toHaveAccessibleDescription('Lý do tối đa 1.000 ký tự. Hãy rút gọn');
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

  it.each([
    [
      'someone changed the entry first (4b)',
      () => answerRefusal(journalAmendRefusalFixtures.changed),
      'Bút toán BT-2027-00005 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:10 20/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'the period was locked after the check (1b)',
      () => answerRefusal(journalAmendRefusalFixtures.amendBlocked),
      'Kỳ 01/2027 đã khóa nên không hủy được bút toán. Hãy nhờ Kế toán trưởng mở lại kỳ rồi hủy',
    ],
    [
      'the write failed half-way (5a)',
      () => answerRefusal({ status: 500, body: { code: EApiErrorCode.Internal } }),
      'Hủy bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'the log could not be written (FIN-21 E1)',
      () => answerRefusal({ status: 500, body: { code: EApiErrorCode.AuditLogWriteFailed } }),
      'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
    ],
    [
      'the connection was lost (MSG-CHUNG-34)',
      () => HttpResponse.error(),
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    ],
  ])('keeps the dialog open with the reason when %s', async (_case, answer, text) => {
    server.use(http.post('*/journal-entries/:id/cancel', answer));
    const dialog = await openCancel();

    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Ghi trùng chứng từ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy bút toán' }));

    expect(await within(dialog).findByText(text)).toBeVisible();
    expect(within(dialog).getByLabelText('Lý do')).toHaveValue('Ghi trùng chứng từ');
    // The keyboard goes on from the button that sent it, and no other box took over.
    const again = within(dialog).getByRole('button', { name: 'Hủy bút toán' });
    await waitFor(() => expect(again).toHaveFocus());
    expect(screen.getAllByRole('dialog')).toEqual([dialog]);
  });
});
