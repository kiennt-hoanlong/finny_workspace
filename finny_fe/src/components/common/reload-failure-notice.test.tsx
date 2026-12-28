import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { addFailedReload } from '@/lib';
import { renderWithProviders } from '@/test-utils';

import { ReloadFailureNotice } from './reload-failure-notice';

const LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';

describe('ReloadFailureNotice', () => {
  const removals: (() => void)[] = [];
  const fail = (isConnectionLost: boolean, requestId?: string) => {
    const retry = vi.fn();
    act(() => {
      removals.push(addFailedReload({ isConnectionLost, requestId, retry }));
    });
    return retry;
  };

  afterEach(() => {
    act(() => removals.splice(0).forEach((remove) => remove()));
  });

  it('shows nothing while every read goes through', () => {
    renderWithProviders(<ReloadFailureNotice />, { locale: 'vi' });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gives the id to quote and asks again for all that failed', async () => {
    renderWithProviders(<ReloadFailureNotice />, { locale: 'vi' });
    const first = fail(false, 'req-9');
    const second = fail(false);

    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent('Đã có lỗi xảy ra');
    expect(notice).toHaveTextContent('Mã yêu cầu: req-9');
    await userEvent.click(within(notice).getByRole('button', { name: 'Thử lại' }));

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('says MSG-CHUNG-35 with "Tải lại" for a lost connection', () => {
    renderWithProviders(<ReloadFailureNotice />, { locale: 'vi' });
    fail(true);

    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent(LOST);
    expect(within(notice).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });
});
