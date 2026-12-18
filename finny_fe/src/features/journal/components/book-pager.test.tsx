import { fireEvent, screen } from '@testing-library/react';

import { renderWithProviders } from '@/test-utils';

import { BookPager } from './book-pager';

describe('BookPager', () => {
  it('says which rows are on screen out of how many, and moves by a page', () => {
    const onPageChange = vi.fn();
    renderWithProviders(
      <BookPager
        meta={{ page: 2, limit: 50, total: 1234, totalPages: 25 }}
        onPageChange={onPageChange}
      />,
      { locale: 'vi' },
    );

    expect(screen.getByText('51 – 100')).toBeInTheDocument();
    expect(screen.getByText('Tổng số: 1.234 dòng')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it('counts runs where the list is one of runs', () => {
    renderWithProviders(
      <BookPager
        meta={{ page: 1, limit: 50, total: 5, totalPages: 1 }}
        onPageChange={vi.fn()}
        unit="runs"
      />,
      { locale: 'vi' },
    );

    expect(screen.getByText('Tổng số: 5 lượt')).toBeInTheDocument();
  });
});
