import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { GridPagination } from './grid-pagination';

const LABELS = {
  first: 'Trang đầu',
  previous: 'Trang trước',
  next: 'Trang sau',
  last: 'Trang cuối',
  pageSize: 'Số dòng/trang',
};

const renderFooter = (page: number, total: number) => {
  const onPageChange = vi.fn();
  render(
    <GridPagination
      labels={LABELS}
      onPageChange={onPageChange}
      page={page}
      pageSize={50}
      total={total}
      totalText={`Tổng số: ${total}`}
    />,
  );
  return onPageChange;
};

describe('GridPagination', () => {
  it('is not there while one page holds every row', () => {
    renderFooter(1, 50);

    expect(screen.queryByText('Tổng số: 50')).not.toBeInTheDocument();
  });

  it('shows the total and the rows of the page, and turns the page', async () => {
    const onPageChange = renderFooter(2, 118);

    expect(screen.getByText('Tổng số: 118')).toBeInTheDocument();
    expect(screen.getByText('51 – 100')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Trang cuối' }));

    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});
