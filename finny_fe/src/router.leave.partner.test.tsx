import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import { server, sessionUserFixture, stubModalDialogs, stubViewportWidth } from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

import { routes } from './router';

/** MSG-CHUNG-37. */
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const HOME = '/';
const LIST = '/catalogs/partners';
const NEW = `${LIST}/new`;
const PARTNER = `${LIST}/pt-1`;
const EDIT = `${PARTNER}/edit`;
const IMPORT = `${LIST}/import`;
const TYPED = 'Công ty CP In Hoa Sen';

const { View, Create, Update } = EPermissionAction;

/** The app at `to`, reached from the directory by a user who may add and edit partners. */
const openFromList = async (to: string) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        permissions: [View, Create, Update].map((action) =>
          composePermissionCode(EAuditModule.Fin03, action),
        ),
      }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [LIST, to] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return {
    path: (): string => router.state.location.pathname,
    goBack: async (): Promise<void> => act(async () => router.navigate(-1)),
  };
};

const nameBox = async () => screen.findByLabelText('Tên đối tác');

const typeName = async (): Promise<void> => {
  const box = await nameBox();
  await userEvent.clear(box);
  await userEvent.type(box, TYPED);
};

const clickHome = async (): Promise<void> => {
  const menu = screen.getByRole('navigation', { name: 'Menu chính' });
  await userEvent.click(within(menu).getByRole('link', { name: 'Tổng quan' }));
};

/** Answers the question, which must be the only one on screen. */
const answer = async (name: string): Promise<void> => {
  const question = await screen.findByRole('dialog', { name: LEAVE });
  expect(screen.getAllByRole('dialog', { name: LEAVE })).toHaveLength(1);
  await userEvent.click(within(question).getByRole('button', { name }));
};

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('leaving a form of the partner directory with typed data (FIN-03 mục 6)', () => {
  it.each([
    ['"Thêm đối tác"', NEW],
    ['"Sửa đối tác"', EDIT],
  ])('%s asks on a menu item, on Back and on "Hủy", once each', async (_form, form) => {
    const { path, goBack } = await openFromList(form);
    await typeName();

    await clickHome();
    await answer('Ở lại');
    await goBack();
    await answer('Ở lại');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await answer('Ở lại');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(path()).toBe(form);
    expect(await nameBox()).toHaveValue(TYPED);

    await goBack();
    await answer('Vẫn rời đi');
    await waitFor(() => expect(path()).toBe(LIST));
  });

  it('asks nothing while nothing is typed', async () => {
    const { path } = await openFromList(NEW);
    await nameBox();

    await clickHome();

    await waitFor(() => expect(path()).toBe(HOME));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks nothing of a save that leads to the partner, which says it was saved', async () => {
    const { path } = await openFromList(EDIT);
    await typeName();

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã lưu đối tác NCC0001')).toBeVisible();
    await waitFor(() => expect(path()).toBe(PARTNER));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks on Back over a dialog of the partner page with something typed in it', async () => {
    const { path, goBack } = await openFromList(PARTNER);
    await userEvent.click(await screen.findByRole('button', { name: 'Đổi mã' }));
    await userEvent.type(screen.getByLabelText('Mã mới'), 'DT00200');

    await goBack();
    await answer('Ở lại');

    expect(path()).toBe(PARTNER);
    expect(screen.getByLabelText('Mã mới')).toHaveValue('DT00200');

    await goBack();
    await answer('Vẫn rời đi');
    await waitFor(() => expect(path()).toBe(LIST));
  });

  it('asks before a file chosen on "Nhập từ Excel" is lost, but not between its two tabs', async () => {
    const { path, goBack } = await openFromList(IMPORT);
    await userEvent.upload(
      await screen.findByLabelText('Tệp Excel theo mẫu'),
      new File(['x'], 'DanhBa.xlsx'),
    );

    await userEvent.click(screen.getByRole('tab', { name: /^Dòng chờ chọn/ }));
    await userEvent.click(screen.getByRole('tab', { name: 'Lượt nhập' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await clickHome();
    await answer('Ở lại');
    expect(path()).toBe(IMPORT);
    expect(screen.getByText('DanhBa.xlsx')).toBeVisible();

    await goBack();
    await answer('Vẫn rời đi');
    await waitFor(() => expect(path()).toBe(LIST));
  });

  it('asks once before "Hủy" leaves the address of "Đổi mã" for the partner', async () => {
    const { path } = await openFromList(`${PARTNER}/change-code`);
    await userEvent.type(await screen.findByLabelText('Mã mới'), 'DT00200');

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await answer('Vẫn rời đi');

    await waitFor(() => expect(path()).toBe(PARTNER));
    // The page of the partner is drawn anew: only then would a dialog open by itself.
    expect(await screen.findByRole('button', { name: 'Đổi mã' })).toBeEnabled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks nothing of "Gửi duyệt" at the address of "Đổi mã", which Back does not reach', async () => {
    const { path, goBack } = await openFromList(`${PARTNER}/change-code`);
    await userEvent.type(await screen.findByLabelText('Mã mới'), 'DT00200');
    await userEvent.type(screen.getByLabelText('Lý do'), 'Khớp mã trên hợp đồng');

    await userEvent.click(screen.getByRole('button', { name: 'Gửi duyệt' }));

    expect(await screen.findByRole('heading', { name: 'Yêu cầu đổi mã' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await goBack();
    await waitFor(() => expect(path()).toBe(LIST));
  });
});
