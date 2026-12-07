import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getPageRange, Pagination } from './pagination';

const LABELS = {
  first: 'Trang đầu',
  previous: 'Trang trước',
  next: 'Trang sau',
  last: 'Trang cuối',
  pageSize: 'Số dòng/trang',
};

const renderPagination = (
  page: number,
  handlers = { onPageChange: vi.fn(), onPageSizeChange: vi.fn() },
) => {
  render(
    <Pagination
      labels={LABELS}
      page={page}
      pageCount={3}
      pageSize={50}
      pageSizeOptions={[20, 50, 100]}
      rangeText="1 – 50"
      totalText="Tổng số: 125"
      {...handlers}
    />,
  );
  return handlers;
};

const isDisabled = (name: string) => screen.getByRole('button', { name }).hasAttribute('disabled');

describe('Pagination', () => {
  it('computes the rows shown on a page', () => {
    expect([getPageRange(1, 50, 125), getPageRange(3, 50, 125), getPageRange(1, 50, 0)]).toEqual([
      { from: 1, to: 50 },
      { from: 101, to: 125 },
      { from: 0, to: 0 },
    ]);
  });

  it('disables going back on the first page and forward on the last', () => {
    renderPagination(1);
    const first = [isDisabled('Trang đầu'), isDisabled('Trang trước'), isDisabled('Trang sau')];
    screen.getByText('Tổng số: 125').remove();
    expect(first).toEqual([true, true, false]);
  });

  it('moves between pages and changes the page size', async () => {
    const { onPageChange, onPageSizeChange } = renderPagination(2);
    await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await userEvent.click(screen.getByRole('button', { name: 'Trang cuối' }));
    await userEvent.click(screen.getByRole('button', { name: 'Số dòng/trang: 50' }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: '100' }));
    expect([onPageChange.mock.calls, onPageSizeChange.mock.calls]).toEqual([[[3], [3]], [[100]]]);
  });

  it('shows the total and the range', () => {
    renderPagination(1);
    expect([screen.getByText('Tổng số: 125'), screen.getByText('1 – 50')]).toHaveLength(2);
  });
});
