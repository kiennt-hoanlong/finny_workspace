import {
  EApiErrorCode,
  EManualControlLevel,
  EPermissionAction,
  ERecordHistoryChange,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { makeAccount, renderFin02App, server, stubModalDialogs } from '@/test-utils';

import { routes } from '../router';

const { View, Create, Update, Delete } = EPermissionAction;
const READ_AT = '2027-01-12T03:05:00.000Z';
/** 11:00 on 12/01/2027 in Vietnam. */
const SAVED_AT = '2027-01-12T04:00:00.000Z';
const WHO = ['Trần Thị B', 'CHIEF_ACCOUNTANT', SAVED_AT];
const CHANGED = { code: EApiErrorCode.AccountChanged, mentions: ['6417', ...WHO] };
const REMOVED = { code: EApiErrorCode.AccountRemoved, mentions: ['6417', ...WHO] };
const CHANGED_TEXT =
  'Tài khoản 6417 đã được Trần Thị B, Kế toán trưởng, đổi lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất';
const REMOVED_TEXT =
  'Tài khoản 6417 đã được Trần Thị B, Kế toán trưởng, xóa lúc 11:00 12/01/2027. Hãy tải lại trang';
const PASSWORD_DIALOG = 'Xác nhận bằng mật khẩu';

const read = makeAccount({ parentId: null, level: 1, isOwn: true, updatedAt: READ_AT });
/** What another session made of it. */
const saved = { ...read, name: 'Tên của người khác', updatedAt: SAVED_AT };

const HISTORY = {
  items: [
    {
      id: '7-0',
      occurredAt: READ_AT,
      actorName: 'Phạm Thị Hai',
      companyName: null,
      permissionCode: null,
      parentName: null,
      followedCode: null,
      change: ERecordHistoryChange.Created,
      field: null,
      before: null,
      after: null,
    },
  ],
  meta: { page: 1, limit: 50, total: 1, totalPages: 1 },
};

/** The chart over a backend whose account the test changes; every write is refused with `refusal`. */
const openChart = async (
  refusal: { code: EApiErrorCode; mentions: string[] } | null,
  first = read,
  { isDeleted } = { isDeleted: false },
) => {
  const db = {
    account: first,
    isListed: true,
    isDeleted,
    historyStatus: 200,
    listRead: Promise.resolve(),
  };
  const sent: unknown[] = [];
  const notFound = () =>
    HttpResponse.json(
      { code: EApiErrorCode.NotFound, message: 'Account not found' },
      { status: 404 },
    );
  const refuse = () => HttpResponse.json({ ...refusal, message: 'refused' }, { status: 409 });
  server.use(
    http.get('*/api/backend/accounts', async () => {
      await db.listRead;
      return HttpResponse.json(db.isListed ? [db.account] : []);
    }),
    http.get('*/api/backend/accounting-regulations/options', () => HttpResponse.json([])),
    http.get('*/api/backend/accounts/:id', () =>
      db.isDeleted ? notFound() : HttpResponse.json(db.account),
    ),
    http.get('*/api/backend/accounts/:id/history', () => {
      if (db.isDeleted) return notFound();
      if (db.historyStatus !== 200) return new HttpResponse(null, { status: db.historyStatus });
      return HttpResponse.json(HISTORY);
    }),
    http.get('*/api/backend/accounts/:id/control-raise', () =>
      HttpResponse.json({ codes: ['64171'], otherCompanyCount: 0 }),
    ),
    http.patch('*/api/backend/accounts/:id', async ({ request }) => {
      sent.push(await request.json());
      if (refusal) return refuse();
      db.account = saved;
      return HttpResponse.json(saved);
    }),
    http.post('*/api/backend/accounts', refuse),
    http.post('*/api/backend/accounts/:id/deactivate', refuse),
    http.delete('*/api/backend/accounts/:id', refuse),
  );
  const { queryClient } = renderFin02App({
    routes,
    route: '/catalogs/accounts',
    actions: [View, Create, Update, Delete, EPermissionAction.ChangePolicy],
  });
  await userEvent.click(await screen.findByRole('row', { name: /^6417/ }));
  const detail = await screen.findByRole('region', { name: 'Chi tiết tài khoản' });
  return {
    db,
    sent,
    detail,
    /**
     * The list no longer has the account: deleted, so every read of it is a 404 as on the server, or
     * left out by the filter "Đang dùng".
     */
    leaveList: async (now: { isDeleted: boolean }) => {
      db.isListed = false;
      db.isDeleted = now.isDeleted;
      await act(async () => queryClient.invalidateQueries());
      await waitFor(() =>
        expect(screen.queryByRole('row', { name: /^6417/, hidden: true })).not.toBeInTheDocument(),
      );
    },
    press: async (name: string) => {
      await userEvent.click(within(detail).getByRole('button', { name }));
      return screen.findByRole('dialog');
    },
    /** The list behind the dialog reads what another session saved, as on coming back to the tab. */
    readAgain: async (now = saved) => {
      db.account = now;
      await act(async () => queryClient.invalidateQueries());
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /^6417/, hidden: true })).toHaveTextContent(
          saved.name,
        ),
      );
    },
  };
};

const clickIn = async (dialog: HTMLElement, name: string) =>
  userEvent.click(within(dialog).getByRole('button', { name }));

/** Out of a form with something typed: "Hủy" asks first (MSG-CHUNG-37). */
const leaveForm = async (form: HTMLElement) => {
  await clickIn(form, 'Hủy');
  await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
};

const typeEnglishName = async (form: HTMLElement, text: string) =>
  userEvent.type(within(form).getByLabelText(/^Tên tiếng Anh/), text);

describe('an account saved since its dialog was opened (US-01, FIN-02 2.3 dòng 6)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H73, E67 sends its version, stays open with what was typed, and never takes the new one', async () => {
    const { sent, press } = await openChart(CHANGED);
    const form = await press('Sửa');
    await typeEnglishName(form, 'Outside services');
    await clickIn(form, 'Lưu');

    expect(await within(form).findByText(CHANGED_TEXT)).toBeInTheDocument();
    expect(within(form).getByLabelText(/^Tên tiếng Anh/)).toHaveValue('Outside services');
    expect(sent).toEqual([
      expect.objectContaining({ nameEn: 'Outside services', expectedUpdatedAt: READ_AT }),
    ]);

    await clickIn(form, 'Lưu');
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject({ expectedUpdatedAt: READ_AT });
    expect(await within(form).findByText(CHANGED_TEXT)).toBeInTheDocument();
  });

  it('H74 tells the user they saved it themselves in another tab', async () => {
    const { press } = await openChart({
      code: EApiErrorCode.AccountChangedByYou,
      mentions: ['6417', SAVED_AT],
    });
    const form = await press('Sửa');
    await clickIn(form, 'Lưu');

    expect(
      await within(form).findByText(
        'Bạn vừa đổi tài khoản 6417 ở thẻ trình duyệt khác lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ),
    ).toBeInTheDocument();
  });

  it('H75 read again behind the dialog, it still goes with the version of the dialog', async () => {
    const { sent, press, readAgain } = await openChart(CHANGED);
    const form = await press('Sửa');
    await readAgain();
    await typeEnglishName(form, 'Outside services');
    await clickIn(form, 'Lưu');

    expect(await within(form).findByText(CHANGED_TEXT)).toBeInTheDocument();
    expect(sent).toEqual([
      expect.objectContaining({ name: read.name, expectedUpdatedAt: READ_AT }),
    ]);
  });

  it('H75 locked by someone else behind the dialog: no lock is lifted, the change is told', async () => {
    const { sent, press, readAgain } = await openChart(CHANGED);
    const form = await press('Sửa');
    await readAgain({ ...saved, postingLocked: true });
    await typeEnglishName(form, 'Outside services');
    await clickIn(form, 'Lưu');

    expect(await within(form).findByText(CHANGED_TEXT)).toBeInTheDocument();
    expect(sent).toEqual([expect.objectContaining({ expectedUpdatedAt: READ_AT })]);
    expect(sent[0]).not.toHaveProperty('postingLocked');
  });

  it('H75 unlocked by someone else behind the dialog: lifting the lock still asks for its ground', async () => {
    const { sent, press, readAgain } = await openChart(CHANGED, { ...read, postingLocked: true });
    const form = await press('Sửa');
    await readAgain({ ...saved, postingLocked: false });
    await userEvent.click(within(form).getByRole('switch', { name: 'Khóa ghi sổ' }));
    await clickIn(form, 'Lưu');

    expect(
      await within(form).findByText(
        'Chưa chọn quy chế làm căn cứ bỏ khóa ghi sổ. Hãy chọn quy chế hạch toán kế toán',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('a save with the password is told once the list has the new version, for the next "Sửa"', async () => {
    const { db, sent, press } = await openChart(null);
    const form = await press('Sửa');
    await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Tự do' }));
    await clickIn(form, 'Lưu');
    const password = await screen.findByRole('dialog', { name: PASSWORD_DIALOG });
    let letListThrough = (): void => undefined;
    db.listRead = new Promise((resolve) => {
      letListThrough = resolve;
    });
    await userEvent.type(within(password).getByLabelText('Mật khẩu hiện tại'), 'password123');
    await clickIn(password, 'Xác nhận');
    await waitFor(() => expect(sent).toHaveLength(1));
    await act(async () => delay(50));

    expect(screen.queryByText('Đã lưu tài khoản 6417')).not.toBeInTheDocument();
    expect(form).toBeInTheDocument();

    letListThrough();
    expect(await screen.findByText('Đã lưu tài khoản 6417')).toBeInTheDocument();
    await clickIn(await press('Sửa'), 'Lưu');
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject({ expectedUpdatedAt: SAVED_AT });
  });

  it.each([
    ['E68 deleted', REMOVED, REMOVED_TEXT],
    ['E69 put out of use, under the filter "Đang dùng",', CHANGED, CHANGED_TEXT],
  ])(
    '%s by someone else behind the dialog: it stays as filled, and "Lưu" says so',
    async (...row) => {
      const [, refusal, sentence] = row;
      const { sent, detail, press, leaveList } = await openChart(refusal);
      expect(await within(detail).findByText('Thêm tài khoản')).toBeInTheDocument();
      const form = await press('Sửa');
      await typeEnglishName(form, 'Outside services');
      await leaveList({ isDeleted: refusal === REMOVED });

      expect(form).toBeInTheDocument();
      expect(within(form).getByLabelText(/^Tên tiếng Anh/)).toHaveValue('Outside services');
      await clickIn(form, 'Lưu');
      expect(await within(form).findByText(sentence)).toBeInTheDocument();
      expect(sent).toEqual([
        expect.objectContaining({ nameEn: 'Outside services', expectedUpdatedAt: READ_AT }),
      ]);

      // Closed, the detail follows the list again.
      await leaveForm(form);
      await waitFor(() => expect(detail).not.toBeInTheDocument());
    },
  );

  it('E71 the history that cannot be read again stays as it was', async () => {
    const { db, detail, press, readAgain } = await openChart(CHANGED);
    expect(await within(detail).findByText('Thêm tài khoản')).toBeInTheDocument();
    const form = await press('Sửa');
    db.historyStatus = 500;
    await readAgain({ ...saved, updatedAt: READ_AT });

    expect(form).toBeInTheDocument();
    expect(within(detail).getByText('Thêm tài khoản')).toBeInTheDocument();
  });

  it('E72 an account deleted before its detail was opened has no history to show', async () => {
    const { detail } = await openChart(REMOVED, read, { isDeleted: true });

    await waitFor(() => expect(detail.querySelector('[aria-busy="true"]')).toBeNull());
    expect(detail).toBeInTheDocument();
    expect(within(detail).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
  });

  it('E70, H85 so does the form of a new child when its parent leaves the list, and "Lưu" says so', async () => {
    const { detail, press, leaveList } = await openChart(REMOVED);
    expect(await within(detail).findByText('Thêm tài khoản')).toBeInTheDocument();
    const form = await press('Thêm tài khoản con');
    await typeEnglishName(form, 'Outside services');
    await leaveList({ isDeleted: true });

    expect(form).toBeInTheDocument();
    expect(within(form).getByLabelText(/^Tên tiếng Anh/)).toHaveValue('Outside services');
    // The form starts the code with the one of the parent.
    await userEvent.type(within(form).getByLabelText(/^Số hiệu/), '1');
    await userEvent.type(within(form).getByLabelText(/^Tên tài khoản/), 'Chi phí khác');
    await clickIn(form, 'Lưu');
    expect(await within(form).findByText(REMOVED_TEXT)).toBeInTheDocument();
    expect(within(form).getByLabelText(/^Số hiệu/)).toHaveValue('64171');
    expect(within(form).getByLabelText(/^Tên tài khoản/)).toHaveValue('Chi phí khác');
    expect(within(form).getByLabelText(/^Tên tiếng Anh/)).toHaveValue('Outside services');
    await leaveForm(form);
    await waitFor(() => expect(detail).not.toBeInTheDocument());
  });

  it('H77, H78 so it does through the raise and the password; the refusal is told on the form', async () => {
    const { sent, press, readAgain } = await openChart(CHANGED);
    const form = await press('Sửa');
    await userEvent.click(within(form).getByRole('combobox', { name: 'Mức kiểm soát lập tay' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Chặn' }));
    await clickIn(form, 'Lưu');
    const raise = await screen.findByRole('dialog', { name: /sẽ nâng 1 tài khoản con/ });
    await readAgain();
    await clickIn(raise, 'Nâng và lưu');
    const password = await screen.findByRole('dialog', { name: PASSWORD_DIALOG });
    await userEvent.type(within(password).getByLabelText('Mật khẩu hiện tại'), 'password123');
    await clickIn(password, 'Xác nhận');

    expect(await within(form).findByText(CHANGED_TEXT)).toBeInTheDocument();
    expect(sent).toEqual([
      expect.objectContaining({
        manualControlLevel: EManualControlLevel.Blocked,
        expectedUpdatedAt: READ_AT,
      }),
    ]);
    expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Mật khẩu không đúng/)).not.toBeInTheDocument();
  });

  it.each([
    ['Sửa', 'Lưu'],
    ['Ngừng dùng', 'Ngừng dùng'],
    ['Xóa', 'Xóa'],
  ])('H76 "%s" says who deleted it', async (action, confirm) => {
    const { press } = await openChart(REMOVED);
    const dialog = await press(action);
    await clickIn(dialog, confirm);

    expect(await within(dialog).findByText(REMOVED_TEXT)).toBeInTheDocument();
  });
});
