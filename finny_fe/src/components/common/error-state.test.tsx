import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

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
