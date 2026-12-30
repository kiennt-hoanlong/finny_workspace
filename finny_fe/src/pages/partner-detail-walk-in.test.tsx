import { EApiErrorCode, EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { sessionOptions } from '@/features/auth';
import {
  fin03Cells,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
  walkInPartnerFixture,
} from '@/test-utils';

import { PartnerCommandPage } from './partner-command-page';
import { PartnerDetailPage } from './partner-detail-page';

const NOT_DELETED = 'Khách lẻ là đối tác dùng chung nên không xóa được';

/** The page of "Khách lẻ", or its address of "Xóa", for a user who may do everything with partners. */
const openPage = async (address: '' | '/delete' = '') => {
  signInWith(
    fin03Cells(EPermissionAction.Create, EPermissionAction.Update, EPermissionAction.Delete),
  );
  const deletions: string[] = [];
  server.use(
    http.get('*/partners/:id', () => HttpResponse.json(walkInPartnerFixture)),
    http.delete('*/partners/:id', ({ params }) => {
      deletions.push(String(params.id));
      return HttpResponse.json({ code: EApiErrorCode.PartnerIsWalkIn }, { status: 409 });
    }),
  );
  const { queryClient } = renderWithProviders(
    <Routes>
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
      <Route
        element={<PartnerCommandPage command="delete" />}
        path="catalogs/partners/:id/delete"
      />
    </Routes>,
    { route: `/catalogs/partners/${walkInPartnerFixture.id}${address}`, locale: 'vi' },
  );
  await screen.findByRole('heading', { level: 1, name: 'KHACH-LE Khách lẻ' });
  await queryClient.query(sessionOptions);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  return deletions;
};

describe('The page of "Khách lẻ" (QT-37 b)', () => {
  beforeAll(stubModalDialogs);

  beforeEach(() => {
    stubViewportWidth(1440);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('offers neither "Đề xuất gộp" nor "Xóa", but the rest (UC 4.3, 1c)', async () => {
    await openPage();

    expect(screen.queryByRole('button', { name: 'Đề xuất gộp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sửa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ngừng dùng' })).toBeInTheDocument();
    expect(screen.getByText('Nạp sẵn')).toBeInTheDocument();
    expect(screen.queryByText(NOT_DELETED)).not.toBeInTheDocument();
  });

  it('says at the address of "Xóa" that it is not deleted, and asks nothing (UC 4.8, 3d)', async () => {
    const deletions = await openPage('/delete');

    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent(NOT_DELETED);
    expect(notice).toHaveTextContent('Hãy ngừng dùng nếu không cần');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deletions).toEqual([]);
  });
});
