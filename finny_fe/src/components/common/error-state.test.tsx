import { EApiErrorCode } from '@finny/shared';
import { useQueries } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { I18nProvider } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';
import { renderWithProviders } from '@/test-utils';

import { ErrorState } from './error-state';

describe('ErrorState', () => {
  it('offers to try again', async () => {
    const handleRetry = vi.fn();
    renderWithProviders(<ErrorState onRetry={handleRetry} />);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it('shows the request id to quote in a report', () => {
    renderWithProviders(<ErrorState onRetry={vi.fn()} requestId="3f2a-77c1" />);

    expect(screen.getByText('Request ID: 3f2a-77c1')).toBeInTheDocument();
  });

  it('says nothing about a request when the failure has no id', () => {
    renderWithProviders(<ErrorState onRetry={vi.fn()} />);

    expect(screen.queryByText(/Request ID/)).not.toBeInTheDocument();
  });
});

const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const NO_ANSWER = new NetworkError();
const UPSTREAM_DOWN = new ApiError(502, 'Bad Gateway', {
  code: EApiErrorCode.UpstreamUnavailable,
  requestId: 'req-1',
});
const BROKEN = new ApiError(500, 'Internal Server Error', { requestId: 'req-2' });

/** A page of several reads, each failing with its error (`null` answers), as the pages do. */
const FailingPage = ({ errors, onRetry }: { errors: (Error | null)[]; onRetry: () => void }) => {
  const queries = useQueries({
    queries: errors.map((error, index) => ({
      queryKey: ['read', index],
      queryFn: async () => (error ? Promise.reject(error) : Promise.resolve('ok')),
    })),
  });
  return queries.every(({ isPending }) => !isPending) ? <ErrorState onRetry={onRetry} /> : null;
};

describe('ErrorState when the connection was lost (MSG-CHUNG-35)', () => {
  it.each([
    ['no answer came at all', [NO_ANSWER]],
    ['the backend could not be reached', [UPSTREAM_DOWN]],
    ['every read that failed was lost', [NO_ANSWER, null, UPSTREAM_DOWN]],
  ])('R32: %s', async (_case, errors) => {
    const handleRetry = vi.fn();
    renderWithProviders(<FailingPage errors={errors} onRetry={handleRetry} />, { locale: 'vi' });

    expect(await screen.findByRole('alert')).toHaveTextContent(CONNECTION_LOST);
    expect(screen.queryByText('Đã có lỗi xảy ra')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['another failure', [BROKEN]],
    ['a bug of this app', [new TypeError('x is not a function')]],
    ['one failure of another kind among the lost ones', [NO_ANSWER, BROKEN]],
  ])('R33: %s keeps "Đã có lỗi xảy ra"', async (_case, errors) => {
    renderWithProviders(<FailingPage errors={errors} onRetry={vi.fn()} />, { locale: 'vi' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(screen.queryByText(CONNECTION_LOST)).not.toBeInTheDocument();
  });

  it('keeps the request id of a backend that could not be reached', () => {
    renderWithProviders(
      <ErrorState error={UPSTREAM_DOWN} onRetry={vi.fn()} requestId={UPSTREAM_DOWN.requestId} />,
      { locale: 'vi' },
    );

    expect(screen.getByRole('alert')).toHaveTextContent(CONNECTION_LOST);
    expect(screen.getByText('Mã yêu cầu: req-1')).toBeInTheDocument();
  });

  it('does not look at a failed read no longer on screen', async () => {
    const { rerender } = renderWithProviders(
      <FailingPage errors={[NO_ANSWER]} onRetry={vi.fn()} />,
      {
        locale: 'vi',
      },
    );
    await screen.findByText(CONNECTION_LOST);

    rerender(<ErrorState onRetry={vi.fn()} />);

    expect(await screen.findByText('Đã có lỗi xảy ra')).toBeInTheDocument();
  });

  it('goes by the error it is given, and needs no query client', () => {
    const show = (error: unknown) => (
      <I18nProvider locale="vi">
        <ErrorState error={error} onRetry={vi.fn()} />
      </I18nProvider>
    );
    const { rerender } = render(show(NO_ANSWER));
    expect(screen.getByRole('alert')).toHaveTextContent(CONNECTION_LOST);

    rerender(show(BROKEN));
    expect(screen.getByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');

    rerender(show(undefined));
    expect(screen.getByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');
  });
});
