import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { hasUnsavedChanges } from '@/lib';
import { productFixture, renderWithProviders, server } from '@/test-utils';

import { CreateProductForm } from './create-product-form';

describe('CreateProductForm', () => {
  it('shows translated validation errors for invalid input', async () => {
    const { router } = renderWithProviders(<CreateProductForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('At least 2 characters')).toBeInTheDocument();
    expect(screen.getByText('Must be greater than 0')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('navigates to the created product on success', async () => {
    const { router } = renderWithProviders(<CreateProductForm />);
    await userEvent.type(screen.getByLabelText('Product name'), 'Coffee');
    await userEvent.clear(screen.getByLabelText('Price'));
    await userEvent.type(screen.getByLabelText('Price'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/products/p-1'));
  });

  it('sends the status picked in the status list', async () => {
    let sentBody: unknown;
    server.use(
      http.post('*/products', async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(productFixture, { status: 201 });
      }),
    );
    const { router } = renderWithProviders(<CreateProductForm />);
    await userEvent.type(screen.getByLabelText('Product name'), 'Coffee');
    await userEvent.clear(screen.getByLabelText('Price'));
    await userEvent.type(screen.getByLabelText('Price'), '12');
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(screen.getByRole('option', { name: 'Active' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/products/p-1'));
    expect(sentBody).toMatchObject({ status: 'ACTIVE' });
  });

  it('explains that only administrators can create', async () => {
    server.use(http.post('*/products', () => HttpResponse.json({}, { status: 403 })));
    renderWithProviders(<CreateProductForm />);
    await userEvent.type(screen.getByLabelText('Product name'), 'Coffee');
    await userEvent.clear(screen.getByLabelText('Price'));
    await userEvent.type(screen.getByLabelText('Price'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Only administrators can add products')).toBeInTheDocument();
  });

  it('warns that the product may have been saved when the request ran out of time', async () => {
    server.use(http.post('*/products', () => HttpResponse.json({}, { status: 504 })));
    renderWithProviders(<CreateProductForm />);
    await userEvent.type(screen.getByLabelText('Product name'), 'Coffee');
    await userEvent.clear(screen.getByLabelText('Price'));
    await userEvent.type(screen.getByLabelText('Price'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await screen.findByText(/Your action may have gone through: check before you try again/),
    ).toBeInTheDocument();
  });

  it('falls back to the general message for a failure it has no words for', async () => {
    server.use(http.post('*/products', () => HttpResponse.json({}, { status: 500 })));
    renderWithProviders(<CreateProductForm />);
    await userEvent.type(screen.getByLabelText('Product name'), 'Coffee');
    await userEvent.clear(screen.getByLabelText('Price'));
    await userEvent.type(screen.getByLabelText('Price'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Something went wrong. Please try again.')).toBeInTheDocument();
  });

  it('declares its unsaved input, for whoever is about to drop it (2a)', async () => {
    const { unmount } = renderWithProviders(<CreateProductForm />);
    expect(hasUnsavedChanges()).toBe(false);
    await userEvent.type(screen.getByLabelText('Product name'), 'Coffee');
    expect(hasUnsavedChanges()).toBe(true);
    unmount();
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('says to reload when the working company changed in another tab (3b)', async () => {
    server.use(
      http.post('*/products', () =>
        HttpResponse.json({ code: EApiErrorCode.WorkingCompanyChanged }, { status: 409 }),
      ),
    );
    const { router } = renderWithProviders(<CreateProductForm />, { locale: 'vi' });
    await userEvent.type(screen.getByLabelText('Tên sản phẩm'), 'Coffee');
    await userEvent.clear(screen.getByLabelText('Giá'));
    await userEvent.type(screen.getByLabelText('Giá'), '12');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(
      await screen.findByText('Pháp nhân đang làm việc đã đổi ở tab khác. Hãy tải lại trang'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});
