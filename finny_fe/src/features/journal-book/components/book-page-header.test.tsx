import { screen, within } from '@testing-library/react';

import { renderWithProviders } from '@/test-utils';

import { BookPageHeader } from './book-page-header';

describe('BookPageHeader', () => {
  it('leads back to "Kế toán", and names the book, its form and the working company', async () => {
    renderWithProviders(
      <BookPageHeader
        actions={<button type="button">Xuất sang MISA</button>}
        formCode="S03a-DN"
        title="Sổ Nhật ký chung"
      />,
      { locale: 'vi' },
    );

    expect(await screen.findByText('Pháp nhân: Hoàn Long')).toBeInTheDocument();
    const crumbs = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(crumbs).getByRole('link', { name: 'Kế toán' })).toHaveAttribute(
      'href',
      '/ledger',
    );
    expect(within(crumbs).getByText('Sổ sách')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { level: 1, name: 'Sổ Nhật ký chung' })).toBeInTheDocument();
    expect(screen.getByText('Mẫu S03a-DN')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất sang MISA' })).toBeInTheDocument();
  });

  it('takes another last crumb, and says what the figures are of after the company', async () => {
    renderWithProviders(<BookPageHeader scope="kỳ 01/2027" section="Số dư" title="Số dư" />, {
      locale: 'vi',
    });

    expect(await screen.findByText('Pháp nhân: Hoàn Long, kỳ 01/2027')).toBeInTheDocument();
    const crumbs = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(crumbs).getByText('Số dư')).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByText(/^Mẫu/)).not.toBeInTheDocument();
  });

  it('makes a way of the last crumb when it names the page that holds the screen', () => {
    renderWithProviders(
      <BookPageHeader
        section="Bảng lương 07/2025"
        sectionPath="/ledger/payroll-imports/pi-1"
        title="Chưa có số"
      />,
      { locale: 'vi' },
    );

    const crumbs = within(screen.getByRole('navigation', { name: 'Đường dẫn' }));
    const crumb = crumbs.getByRole('link', { name: 'Bảng lương 07/2025' });
    expect(crumb).toHaveAttribute('href', '/ledger/payroll-imports/pi-1');
    // The page on screen is not the one it names.
    expect(crumb).not.toHaveAttribute('aria-current');
  });
});
