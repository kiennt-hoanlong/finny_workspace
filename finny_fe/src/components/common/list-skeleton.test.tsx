import { onlineManager, useQuery } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from '@/test-utils';

import { ListSkeleton } from './list-skeleton';

describe('ListSkeleton', () => {
  it('renders five placeholder rows by default', () => {
    render(<ListSkeleton />);
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
  });

  it('renders the requested number of rows', () => {
    render(<ListSkeleton rows={2} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});

/** A page that reads its rows, the skeleton shown until they come. */
const LoadingPage = ({ read }: { read: () => Promise<string> }) => {
  const { data } = useQuery({ queryKey: ['rows'], queryFn: read });
  return data === undefined ? <ListSkeleton /> : <p>{data}</p>;
};

describe('ListSkeleton while the browser is offline (MSG-CHUNG-35)', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('R32: a read that waits for the network says so, and loads once it is back', async () => {
    onlineManager.setOnline(false);
    const read = vi.fn(() => Promise.resolve('641'));
    renderWithProviders(<LoadingPage read={read} />, { locale: 'vi' });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(read).not.toHaveBeenCalled();

    act(() => onlineManager.setOnline(true));
    expect(await screen.findByText('641')).toBeInTheDocument();
  });

  it('keeps the placeholder rows while a read is on its way', () => {
    const neverAnswered = new Promise<string>(() => {});
    renderWithProviders(<LoadingPage read={async () => neverAnswered} />);

    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
