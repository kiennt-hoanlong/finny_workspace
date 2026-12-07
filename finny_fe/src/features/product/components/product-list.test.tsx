import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, server } from '@/test-utils';

import { ProductList } from './product-list';

describe('ProductList', () => {
  it('renders products returned by the API', async () => {
    renderWithProviders(<ProductList />);
    expect(await screen.findByText('Sample product 1')).toBeInTheDocument();
    expect(screen.getByText('Sample product 2')).toBeInTheDocument();
  });

  it('shows the empty state when no products match', async () => {
    server.use(
      http.get('*/products', () =>
        HttpResponse.json({ items: [], meta: { page: 1, limit: 5, total: 0, totalPages: 0 } }),
      ),
    );
    renderWithProviders(<ProductList />);
    expect(await screen.findByText('No products found')).toBeInTheDocument();
  });

  it('requests the page from the URL search params', async () => {
    let requestedPage: string | null = null;
    server.use(
      http.get('*/products', ({ request }) => {
        requestedPage = new URL(request.url).searchParams.get('page');
        return HttpResponse.json({
          items: [],
          meta: { page: 2, limit: 5, total: 0, totalPages: 0 },
        });
      }),
    );
    renderWithProviders(<ProductList />, { searchParams: '?page=2' });
    await screen.findByText('No products found');
    expect(requestedPage).toBe('2');
  });
});
