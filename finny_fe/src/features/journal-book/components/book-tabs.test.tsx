import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders, stubViewportWidth } from '@/test-utils';

import { BookTabs } from './book-tabs';

describe('BookTabs', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('links to the four books, the one on screen marked', () => {
    stubViewportWidth(1440);
    renderWithProviders(<BookTabs />, { locale: 'vi', route: '/ledger/journal?period=ap-2027-01' });

    const bar = screen.getByRole('navigation', { name: 'Sổ sách' });
    const links = within(bar).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Nhật ký chung', '/ledger/journal'],
      ['Sổ cái', '/ledger/general-ledger'],
      ['Sổ chi tiết', '/ledger/sub-ledger'],
      ['Bút toán nháp và đã hủy', '/ledger/journal/drafts'],
    ]);
    expect(within(bar).getByRole('link', { current: 'page' })).toHaveTextContent('Nhật ký chung');
  });

  it('marks the drafts alone on their page, which lies under the path of the journal', () => {
    stubViewportWidth(1440);
    renderWithProviders(<BookTabs />, { locale: 'vi', route: '/ledger/journal/drafts' });

    const marked = screen.getAllByRole('link', { current: 'page' });
    expect(marked.map((link) => link.textContent)).toEqual(['Bút toán nháp và đã hủy']);
  });

  it('is a select on a phone, which opens the chosen book', async () => {
    stubViewportWidth(375);
    const { router } = renderWithProviders(<BookTabs />, {
      locale: 'vi',
      route: '/ledger/general-ledger',
    });

    const select = screen.getByRole('combobox', { name: 'Sổ sách' });
    expect(select).toHaveTextContent('Sổ cái');
    await userEvent.click(select);
    await userEvent.click(await screen.findByRole('option', { name: 'Bút toán nháp và đã hủy' }));

    expect(router.state.location.pathname).toBe('/ledger/journal/drafts');
  });
});
