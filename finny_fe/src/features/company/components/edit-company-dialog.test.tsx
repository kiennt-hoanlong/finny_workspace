import { useState } from 'react';

import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { companyDetailFixture, renderWithProviders, server, stubModalDialogs } from '@/test-utils';

import { EditCompanyDialog } from './edit-company-dialog';

import type { ICompanyDetail } from '@finny/shared';

const newer: ICompanyDetail = {
  ...companyDetailFixture,
  name: 'Tên mới',
  updatedAt: '2027-02-01T03:00:00.000Z',
};

const Page = () => {
  const [company, setCompany] = useState<ICompanyDetail>(companyDetailFixture);
  return (
    <>
      <button onClick={() => setCompany(newer)} type="button">
        read again
      </button>
      <EditCompanyDialog isOpen company={company} onClose={vi.fn()} />
    </>
  );
};

describe('EditCompanyDialog', () => {
  beforeAll(stubModalDialogs);

  it('saves over the version the form was opened with, not one read meanwhile (E32)', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/api/backend/companies/:id', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(newer);
      }),
    );
    renderWithProviders(<Page />, { locale: 'vi' });
    await userEvent.type(await screen.findByLabelText('Địa chỉ'), ' tầng 2');

    fireEvent.click(screen.getByText('read again'));
    expect(await screen.findByText(/^Tên mới/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({
      name: companyDetailFixture.name,
      updatedAt: companyDetailFixture.updatedAt,
    });
  });
});
