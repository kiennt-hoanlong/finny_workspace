import { ELoginAttemptResult, ELoginMethod } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDateTimeSeconds } from '@/lib';
import { renderWithProviders, server } from '@/test-utils';

import { LoginAttemptList } from './login-attempt-list';
import { LoginAttemptToolbar } from './login-attempt-toolbar';

import type { IReviewLoginAttempt } from '@finny/shared';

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
  locale: 'vi' | 'en' = 'vi',
) => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/access-review/login-attempts', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(envelope(rows));
    }),
  );
  renderWithProviders(
    <>
      <LoginAttemptToolbar />
      <LoginAttemptList loading={<p>loading</p>} renderError={() => <p>error</p>} />
    </>,
    { locale, searchParams: '?tab=attempts', hasUrlMemory: true },
  );
  return requests;
};

describe('LoginAttemptList', () => {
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
    renderAttempts([succeeded, viaLark], 'en');

    const table = within(await screen.findByRole('table'));
    expect(table.getByRole('columnheader', { name: 'Login method' })).toBeInTheDocument();
    expect(table.getByText('Finny account')).toBeInTheDocument();
    expect(table.getByText('Via Lark')).toBeInTheDocument();
  });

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

  it('says no attempt is in the range when the list is empty', async () => {
    renderAttempts([]);

    expect(
      await screen.findByText('Không có lượt đăng nhập nào trong khoảng ngày đã chọn'),
    ).toBeInTheDocument();
  });
});
