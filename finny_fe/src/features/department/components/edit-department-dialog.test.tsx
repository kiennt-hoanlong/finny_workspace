import { useState } from 'react';

import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { departmentTreeFixture, renderWithProviders, server, stubModalDialogs } from '@/test-utils';

import { EditDepartmentDialog } from './edit-department-dialog';

import type { IDepartment } from '@finny/shared';

const Page = ({ opened, newer }: { opened: IDepartment; newer: IDepartment }) => {
  const [department, setDepartment] = useState(opened);
  return (
    <>
      <button onClick={() => setDepartment(newer)} type="button">
        read again
      </button>
      <EditDepartmentDialog isOpen department={department} onClose={vi.fn()} onSaved={vi.fn()} />
    </>
  );
};

describe('EditDepartmentDialog', () => {
  beforeAll(stubModalDialogs);

  it('saves over the version the form was opened with, not one read meanwhile (E33)', async () => {
    const opened = departmentTreeFixture.rows.find(({ id }) => id === 'd-qc');
    if (!opened) throw new Error('no department QC in the fixture');
    const newer = { ...opened, name: 'Tên mới', updatedAt: '2027-02-01T03:00:00.000Z' };
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/api/backend/departments/:id', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(newer);
      }),
    );
    renderWithProviders(<Page newer={newer} opened={opened} />, { locale: 'vi' });
    const name = await screen.findByLabelText('Tên phòng ban');
    await userEvent.type(name, ' 2');

    fireEvent.click(screen.getByText('read again'));
    expect(await screen.findByText(/^Tên mới/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ name: `${opened.name} 2`, updatedAt: opened.updatedAt });
  });
});
