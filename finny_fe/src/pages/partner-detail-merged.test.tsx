import { EPermissionAction } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { sessionOptions } from '@/features/auth';
import {
  fin03Cells,
  partnerFixture,
  partnerMergedFixture,
  renderWithProviders,
  server,
  signInWith,
  stubViewportWidth,
} from '@/test-utils';

import { EditPartnerPage } from './edit-partner-page';
import { PartnerCommandPage } from './partner-command-page';
import { PartnerDetailPage } from './partner-detail-page';
import { RouteError } from './route-error';

import type { IPartner } from '@finny/shared';

/** The actions UC 4.3 1a hides on the page of a merged partner, and the "…" menu that holds some. */
const ACTIONS = [
  'Sửa',
  'Đổi mã',
  'Đề xuất gộp',
  'Ngừng dùng',
  'Dùng lại',
  'Xóa',
  'Thêm tài khoản',
  'Thao tác khác',
];

/**
 * The page of `partner`, or what `action` adds to its address, once the partner, its bank accounts
 * and the session are read, for a user who may do everything to partners in Hoàn Long, which is
 * active: what it offers is settled.
 */
const openPage = async (partner: IPartner, action = '') => {
  signInWith(
    fin03Cells(EPermissionAction.Create, EPermissionAction.Update, EPermissionAction.Delete),
  );
  server.use(http.get('*/partners/:id', () => HttpResponse.json(partner)));
  const result = renderWithProviders(
    <Routes>
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
      <Route element={<EditPartnerPage />} path="catalogs/partners/:id/edit" />
      <Route
        element={<PartnerCommandPage command="changeCode" />}
        path="catalogs/partners/:id/change-code"
      />
      <Route
        element={<PartnerCommandPage command="deactivate" />}
        path="catalogs/partners/:id/deactivate"
      />
      <Route
        element={<PartnerCommandPage command="delete" />}
        path="catalogs/partners/:id/delete"
      />
    </Routes>,
    {
      route: `/catalogs/partners/${partner.id}${action}`,
      locale: 'vi',
      errorElement: <RouteError />,
    },
  );
  await screen.findByRole('heading', { level: 1, name: `${partner.code} ${partner.name}` });
  await result.queryClient.query(sessionOptions);
  await waitFor(() => expect(result.queryClient.isFetching()).toBe(0));
  // The bank account card shows its row: what it leaves out, it leaves out for the status.
  // A phone puts the bank and the number on one line.
  expect(await screen.findAllByText(/Vietcombank/)).not.toHaveLength(0);
  return result;
};

const queryAction = (name: string): HTMLElement | null =>
  screen.queryByRole('button', { name }) ?? screen.queryByRole('link', { name });

afterEach(() => {
  server.events.removeAllListeners();
  vi.unstubAllGlobals();
});

describe('The page of a merged partner (UC 4.3, 1a)', () => {
  it.each([1440, 768, 375])('says where it went and offers no action at %i px', async (width) => {
    stubViewportWidth(width);
    await openPage(partnerMergedFixture);

    expect(
      screen.getByText('Đối tác này đã gộp vào DT00125 Công ty TNHH Vật tư Minh An'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Mở DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/pt-125');
    ACTIONS.forEach((name) => {
      expect(queryAction(name), name).toBeNull();
    });
    expect(screen.queryAllByRole('button', { name: /^Thao tác với/ })).toHaveLength(0);
  });

  it.each([
    ['/edit', 'không sửa được', 'UC 4.2 S2a'],
    ['/deactivate', 'không ngừng dùng được', 'UC 4.8 3e'],
    ['/delete', 'không xóa được', 'UC 4.8 3e'],
    ['/change-code', 'không đổi mã được', 'UC 4.10 3e'],
  ])('refuses what %s asks for, and leads to the partner kept', async (address, refused) => {
    stubViewportWidth(1440);
    const writes: string[] = [];
    server.events.on('request:start', ({ request }) => {
      if (request.method !== 'GET') writes.push(`${request.method} ${request.url}`);
    });
    const { router } = await openPage({ ...partnerMergedFixture, code: 'DT00131' }, address);

    expect(
      screen.getByText(
        `Đối tác DT00131 đang ở trạng thái Đã gộp nên ${refused}. ` +
          'Hãy làm việc này ở đối tác giữ lại DT00125',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Mở DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/pt-125');
    // Said once: not beside the sentence of the page opened to be read.
    expect(screen.queryByText(/^Đối tác này đã gộp vào/)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(queryAction('Lưu')).toBeNull();
    ACTIONS.forEach((name) => {
      expect(queryAction(name), name).toBeNull();
    });
    expect(document.title).toContain('DT00131');
    expect(router.state.location.pathname).toBe(
      `/catalogs/partners/${partnerFixture.id}${address}`,
    );
    expect(writes).toEqual([]);
  });

  it('offers the actions to the same user on a partner in use', async () => {
    stubViewportWidth(1440);
    await openPage(partnerFixture);

    expect(screen.getByRole('link', { name: 'Sửa' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đề xuất gộp' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thêm tài khoản' })).toBeInTheDocument();
    expect(screen.queryByText(/^Đối tác này đã gộp vào/)).not.toBeInTheDocument();
  });
});
