import { ELoginAttemptResult, ELoginMethod, EMAIL_MAX_LENGTH } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDateTimeSeconds } from '@/lib';
import {
  dayInvalidText,
  expectDayRefused,
  renderWithProviders,
  retypeDay,
  server,
} from '@/test-utils';

import { LoginAttemptList } from './login-attempt-list';
import { LoginAttemptToolbar } from './login-attempt-toolbar';

import type { IReviewLoginAttempt } from '@finny/shared';
import type { OnUrlUpdateFunction } from 'nuqs/adapters/testing';

const failed: IReviewLoginAttempt = {
  id: 'a-1',
  attemptedAt: '2027-01-12T02:05:41.000Z',
  emailInput: 'ghost@mindra.vn',
  userName: null,
  method: ELoginMethod.Password,
  result: ELoginAttemptResult.Failed,
  failureReason: 'UNKNOWN_EMAIL',
  ip: '42.118.5.201',
};

/** QT-06 b: an input that is not an email is stored as "không hợp lệ", shown as text. */
const invalid: IReviewLoginAttempt = {
  ...failed,
  id: 'a-2',
  emailInput: 'không hợp lệ',
  failureReason: 'INVALID_EMAIL',
};

const succeeded: IReviewLoginAttempt = {
  id: 'a-3',
  attemptedAt: '2027-01-12T01:30:12.000Z',
  emailInput: 'tuananh@hoanlong.vn',
  userName: 'Tuấn Anh',
  method: ELoginMethod.Password,
  result: ELoginAttemptResult.Success,
  failureReason: null,
  ip: '113.161.72.20',
};

/** Written by nothing yet (FIN-04), but the column already has words for it (QT-06 a). */
const viaLark: IReviewLoginAttempt = {
  ...succeeded,
  id: 'a-4',
  emailInput: 'minhchau@mindra.vn',
  userName: 'Minh Châu',
  method: ELoginMethod.Lark,
};

const envelope = (rows: IReviewLoginAttempt[]) => ({
  success: true,
  data: rows,
  meta: { page: 1, limit: 50, total: rows.length, totalPages: rows.length > 0 ? 1 : 0 },
});

const renderAttempts = (
  rows: IReviewLoginAttempt[] = [failed, invalid, succeeded],
  {
    locale = 'vi',
    searchParams = '?tab=attempts',
    onUrlUpdate,
  }: { locale?: 'vi' | 'en'; searchParams?: string; onUrlUpdate?: OnUrlUpdateFunction } = {},
) => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/access-review/login-attempts', ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      const method = query.get('method');
      return HttpResponse.json(envelope(rows.filter((row) => !method || row.method === method)));
    }),
  );
  renderWithProviders(
    <>
      <LoginAttemptToolbar />
      <LoginAttemptList loading={<p>loading</p>} renderError={() => <p>error</p>} />
    </>,
    { locale, searchParams, onUrlUpdate, hasUrlMemory: true },
  );
  return requests;
};

const chooseMethod = async (option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Cách đăng nhập' }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('LoginAttemptList', () => {
  it('says so when a paste into the email box is cut (US-10 H07, TASK-1571)', async () => {
    renderAttempts();
    const box = screen.getByRole('searchbox', { name: 'Tìm theo email' });
    await userEvent.click(box);
    await userEvent.paste('q'.repeat(EMAIL_MAX_LENGTH + 1));

    expect(box).toHaveValue('q'.repeat(EMAIL_MAX_LENGTH));
    expect(
      await screen.findByText('Ô tìm tối đa 254 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('shows each attempt with its time, email, user, result, reason and address, read only (H27)', async () => {
    const requests = renderAttempts();

    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Thời điểm',
      'Email đã nhập',
      'Người dùng',
      'Cách đăng nhập',
      'Kết quả',
      'Lý do thất bại',
      'Địa chỉ IP',
    ]);
    const row = within(within(table).getByText('ghost@mindra.vn').closest('tr') as HTMLElement);
    expect(
      row.getByText(formatVnDateTimeSeconds(new Date(failed.attemptedAt))),
    ).toBeInTheDocument();
    expect(row.getByText('Thất bại')).toBeInTheDocument();
    expect(row.getByText('Email không có tài khoản')).toBeInTheDocument();
    expect(row.getByText('42.118.5.201')).toBeInTheDocument();
    const success = within(within(table).getByText('Tuấn Anh').closest('tr') as HTMLElement);
    expect(success.getByText('Thành công')).toBeInTheDocument();
    expect(within(table).queryByRole('button')).not.toBeInTheDocument();
    expect(requests[0]?.get('limit')).toBe('50');
  });

  it('shows an input that is not an email as "không hợp lệ" (E28)', async () => {
    renderAttempts();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('không hợp lệ')).toBeInTheDocument();
  });

  it('says how each login was made, in the table only (US-08 H31, E33, E35)', async () => {
    renderAttempts([succeeded, viaLark]);

    const table = await screen.findByRole('table');
    const methodOf = (email: string) =>
      within(within(table).getByText(email).closest('tr') as HTMLElement).getAllByRole('cell')[3];
    expect(methodOf('tuananh@hoanlong.vn')).toHaveTextContent(/^Tài khoản Finny$/);
    expect(methodOf('minhchau@mindra.vn')).toHaveTextContent(/^Qua Lark$/);
    // The cards of a phone stay as they were.
    const cards = within(screen.getByRole('list'));
    expect(cards.queryByText(/Tài khoản Finny|Qua Lark/)).not.toBeInTheDocument();
  });

  it('names the column and both methods in English (US-08 E36)', async () => {
    renderAttempts([succeeded, viaLark], { locale: 'en' });

    const table = within(await screen.findByRole('table'));
    expect(table.getByRole('columnheader', { name: 'Login method' })).toBeInTheDocument();
    expect(table.getByText('Finny account')).toBeInTheDocument();
    expect(table.getByText('Via Lark')).toBeInTheDocument();
  });

  it.each([
    ['vi', 'Sai email hoặc mật khẩu'],
    ['en', 'Wrong email or password'],
  ] as const)(
    'gives the reason of a wrong password in the words of QT-06 a, in %s (US-08 E49)',
    async (locale, reason) => {
      renderAttempts([{ ...failed, failureReason: 'WRONG_PASSWORD' }], { locale });

      const table = within(await screen.findByRole('table'));
      expect(table.getByText(reason)).toBeInTheDocument();
    },
  );

  it('filters by email, date range and result (H27)', async () => {
    const requests = renderAttempts();
    await screen.findByRole('table');

    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm theo email' }), 'ghost');
    await userEvent.type(screen.getByRole('textbox', { name: 'Từ ngày' }), '12012027');
    await userEvent.tab();
    await userEvent.type(screen.getByRole('textbox', { name: 'Đến ngày' }), '12012027');
    await userEvent.tab();
    await userEvent.click(screen.getByRole('combobox', { name: 'Kết quả' }));
    await userEvent.click(screen.getByRole('option', { name: 'Kết quả: Thất bại' }));

    await waitFor(() => expect(requests.at(-1)?.get('result')).toBe(ELoginAttemptResult.Failed));
    await waitFor(() => expect(requests.at(-1)?.get('email')).toBe('ghost'));
    const last = requests.at(-1);
    expect(last?.get('from')).toBe('2027-01-12T00:00:00.000+07:00');
    expect(last?.get('to')).toBe('2027-01-12T23:59:59.999+07:00');
  });

  it('has the login method among its filters, before the result, on "Tất cả" (US-08 H31, H34)', async () => {
    renderAttempts();
    await screen.findByRole('table');

    const [method, result] = screen.getAllByRole('combobox');
    expect(method).toHaveAccessibleName('Cách đăng nhập');
    expect(method).toHaveTextContent('Cách đăng nhập: Tất cả');
    expect(result).toHaveAccessibleName('Kết quả');
    await userEvent.click(screen.getByRole('combobox', { name: 'Cách đăng nhập' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Cách đăng nhập: Tất cả',
      'Cách đăng nhập: Tài khoản Finny',
      'Cách đăng nhập: Qua Lark',
    ]);
  });

  it('keeps the logins with a Finny account and goes back to page 1 (US-08 H34)', async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    const requests = renderAttempts([succeeded, viaLark], {
      searchParams: '?tab=attempts&page=2',
      onUrlUpdate,
    });
    await screen.findByText('minhchau@mindra.vn');
    expect(requests.at(-1)?.get('page')).toBe('2');

    await chooseMethod('Cách đăng nhập: Tài khoản Finny');

    await waitFor(() => expect(screen.queryByText('minhchau@mindra.vn')).not.toBeInTheDocument());
    expect(screen.getByText('tuananh@hoanlong.vn')).toBeInTheDocument();
    expect(requests.at(-1)?.get('method')).toBe(ELoginMethod.Password);
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe('?tab=attempts&method=PASSWORD');
  });

  it('keeps the logins through Lark, and shows them all again on "Tất cả" (US-08 H35)', async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    renderAttempts([succeeded, viaLark], { onUrlUpdate });
    await screen.findByText('tuananh@hoanlong.vn');

    await chooseMethod('Cách đăng nhập: Qua Lark');
    await waitFor(() => expect(screen.queryByText('tuananh@hoanlong.vn')).not.toBeInTheDocument());
    expect(screen.getByText('minhchau@mindra.vn')).toBeInTheDocument();

    await chooseMethod('Cách đăng nhập: Tất cả');
    expect(await screen.findByText('tuananh@hoanlong.vn')).toBeInTheDocument();
    expect(screen.getByText('minhchau@mindra.vn')).toBeInTheDocument();
    expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe('?tab=attempts');
  });

  it('says the list is empty while no login came through Lark (US-08 E37)', async () => {
    renderAttempts([succeeded]);
    await screen.findByRole('table');

    await chooseMethod('Cách đăng nhập: Qua Lark');

    expect(
      await screen.findByText('Không có lượt đăng nhập nào trong khoảng ngày đã chọn'),
    ).toBeInTheDocument();
  });

  it('opens filtered from the address of the page (US-08 E40)', async () => {
    const requests = renderAttempts([succeeded, viaLark], {
      searchParams: '?tab=attempts&method=LARK',
    });

    expect(await screen.findByText('minhchau@mindra.vn')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Cách đăng nhập' })).toHaveTextContent(
      'Cách đăng nhập: Qua Lark',
    );
    expect(requests.map((query) => query.get('method'))).toEqual([ELoginMethod.Lark]);
  });

  it('reads an unknown method in the address as "Tất cả" (US-08 E40)', async () => {
    const requests = renderAttempts([succeeded, viaLark], {
      searchParams: '?tab=attempts&method=abc',
    });

    expect(await screen.findByText('minhchau@mindra.vn')).toBeInTheDocument();
    expect(screen.getByText('tuananh@hoanlong.vn')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Cách đăng nhập' })).toHaveTextContent(
      'Cách đăng nhập: Tất cả',
    );
    expect(requests.map((query) => query.has('method'))).toEqual([false]);
  });

  it('names the choices of the login method in English (US-08 E42)', async () => {
    renderAttempts(undefined, { locale: 'en' });
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('combobox', { name: 'Login method' }));

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Login method: All',
      'Login method: Finny account',
      'Login method: Via Lark',
    ]);
  });

  it('says no attempt is in the range when the list is empty', async () => {
    renderAttempts([]);

    expect(
      await screen.findByText('Không có lượt đăng nhập nào trong khoảng ngày đã chọn'),
    ).toBeInTheDocument();
  });

  it.each(['?tab=attempts', '?tab=attempts&from=31/06/2027&to=abc'])(
    'US-08 E95 filters by no day that does not exist, address "%s"',
    async (searchParams) => {
      const urls: string[] = [];
      const requests = renderAttempts(undefined, {
        searchParams,
        onUrlUpdate: ({ queryString }) => urls.push(queryString),
      });
      await screen.findByRole('table');
      const from = screen.getByRole('textbox', { name: 'Từ ngày' });
      expect(from).toHaveValue('');
      await retypeDay(from, '31/06/2027');

      await expectDayRefused(from, 'Từ ngày', '31/06/2027');
      expect(urls).toEqual([]);
      expect(requests.every((query) => !query.has('from') && !query.has('to'))).toBe(true);

      await retypeDay(from, '12/01/2027');
      expect(screen.queryByText(dayInvalidText('Từ ngày'))).not.toBeInTheDocument();
      await waitFor(() =>
        expect(requests.at(-1)?.get('from')).toBe('2027-01-12T00:00:00.000+07:00'),
      );
    },
  );

  describe('the date range (Bảng 3.8)', () => {
    const DAYS_ORDER = 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại';
    const box = (name: string) => screen.getByRole('textbox', { name });
    const daysOf = (query: URLSearchParams | undefined) => [query?.get('from'), query?.get('to')];

    it.each([
      ['Từ ngày', '28/12/2026', 'Đến ngày', '23/12/2026'],
      ['Đến ngày', '23/12/2026', 'Từ ngày', '28/12/2026'],
    ])(
      'US-08 E106 filters by no day when it runs backwards, "%s" given first; the other filters stay',
      async (first, firstDay, second, secondDay) => {
        const requests = renderAttempts(undefined, {
          searchParams: '?tab=attempts&method=PASSWORD',
        });
        await screen.findByRole('table');
        await retypeDay(box(first), firstDay);
        await waitFor(() => expect(daysOf(requests.at(-1))).not.toEqual([null, null]));
        expect(screen.queryByText(DAYS_ORDER)).not.toBeInTheDocument();
        // Its answer is waited for, so the list below is not the one before it.
        await screen.findByRole('table');

        await retypeDay(box(second), secondDay);

        expect(await screen.findByText(DAYS_ORDER)).toBeInTheDocument();
        expect(box(first)).toHaveValue(firstDay);
        expect(box(second)).toHaveValue(secondDay);
        expect(requests.every((query) => !(query.has('from') && query.has('to')))).toBe(true);
        await userEvent.click(screen.getByRole('combobox', { name: 'Kết quả' }));
        await userEvent.click(screen.getByRole('option', { name: 'Kết quả: Thất bại' }));
        await waitFor(() =>
          expect(requests.at(-1)?.get('result')).toBe(ELoginAttemptResult.Failed),
        );
        expect(daysOf(requests.at(-1))).toEqual([null, null]);
        expect(requests.at(-1)?.get('method')).toBe(ELoginMethod.Password);

        await retypeDay(box(second), firstDay);
        await waitFor(() => expect(daysOf(requests.at(-1))).not.toContain(null));
        expect(screen.queryByText(DAYS_ORDER)).not.toBeInTheDocument();
      },
    );

    it('US-08 E106 filters by no day when opened from an address that runs backwards', async () => {
      const requests = renderAttempts(undefined, {
        searchParams: '?tab=attempts&from=2026-12-28&to=2026-12-23',
      });

      await screen.findByRole('table');
      expect(screen.getByText(DAYS_ORDER)).toBeInTheDocument();
      expect(requests.map(daysOf)).toEqual([[null, null]]);
    });

    it('US-08 E107 keeps the list as it was while a box holds a day that does not exist', async () => {
      const requests = renderAttempts(undefined, {
        searchParams: '?tab=attempts&from=2027-01-12',
      });
      await screen.findByRole('table');
      const kept = ['2027-01-12T00:00:00.000+07:00', null];
      const from = box('Từ ngày');

      await userEvent.type(from, '31/06/2027', {
        initialSelectionStart: 0,
        initialSelectionEnd: 10,
      });
      await userEvent.tab();

      await expectDayRefused(from, 'Từ ngày', '31/06/2027');
      expect(requests).toHaveLength(1);

      // The other end alone does not filter while this one is wrong, then both do.
      await retypeDay(box('Đến ngày'), '20/01/2027');
      expect(box('Đến ngày')).toHaveValue('20/01/2027');
      expect(requests).toHaveLength(1);
      await retypeDay(from, '12/01/2027');
      await waitFor(() =>
        expect(daysOf(requests.at(-1))).toEqual([kept[0], '2027-01-20T23:59:59.999+07:00']),
      );
    });
  });
});
