import { ENoticeOpening } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  findToast,
  hoanLongFixture,
  mindraFixture,
  server,
  sessionUserFixture,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { INoticeOpening } from '@finny/shared';

const NOTICE = '6f1c2a34-0000-4000-8000-000000000001';
const OPENING = '*/api/backend/notices/:id/opening';
const open = (over: Partial<INoticeOpening>): INoticeOpening => ({
  result: ENoticeOpening.Open,
  path: '/lark-link',
  switchTo: null,
  recordLabel: null,
  ...over,
});

/** The whole app at the address a button of a Lark message opens, for a user working at Mindra. */
const renderApp = (answer: INoticeOpening, user: Partial<typeof sessionUserFixture> = {}) => {
  stubViewportWidth(1440);
  const asked: string[] = [];
  let session = { ...sessionUserFixture, activeCompany: mindraFixture, ...user };
  server.use(
    http.get('*/api/backend/auth/me', () => HttpResponse.json(session)),
    http.get('*/api/backend/auth/companies', () =>
      HttpResponse.json([hoanLongFixture, mindraFixture]),
    ),
    http.post<{ id: string }>(OPENING, ({ params }) => {
      asked.push(params.id);
      return HttpResponse.json(answer);
    }),
    http.post('*/api/backend/auth/active-company', () => {
      session = { ...session, activeCompany: hoanLongFixture };
      return HttpResponse.json(session);
    }),
  );
  const router = createMemoryRouter(routes, { initialEntries: [`/lark/open/${NOTICE}`] });
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
        })
      }
    >
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, asked };
};

describe('the page a button of a Lark message opens (FIN-04 "Mở bản ghi từ thông báo")', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks the server once and goes on to the record, leaving no entry behind', async () => {
    const { router, asked } = renderApp(open({}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
    expect(asked).toEqual([NOTICE]);
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('moves to the company the record is seen in, and says so', async () => {
    const { router } = renderApp(
      open({ switchTo: { id: hoanLongFixture.id, name: hoanLongFixture.name } }),
    );

    await findToast(`Đã chuyển sang ${hoanLongFixture.name} để mở nội dung này`);
    await waitFor(() => expect(router.state.location.pathname).toBe('/lark-link'));
  });

  it('stays on a screen without data when the viewer may not see the record (E7)', async () => {
    const { router } = renderApp(open({ result: ENoticeOpening.Forbidden, path: null }));

    const block = await screen.findByRole('alert');
    expect(
      within(block).getByRole('heading', { name: 'Bạn không có quyền làm việc này' }),
    ).toBeInTheDocument();
    expect(
      within(block).getByText('Hãy liên hệ quản trị viên. Bạn mở nội dung này từ tin nhắn Lark'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/lark/open/${NOTICE}`);

    await userEvent.click(within(block).getByRole('link', { name: 'Về Trang chủ' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('names the record that is gone, its kind without a capital (E8)', async () => {
    renderApp(open({ result: ENoticeOpening.Gone, path: null, recordLabel: 'Đối tác DT00200' }));

    const block = await screen.findByRole('alert');
    expect(
      within(block).getByRole('heading', { name: 'Không tìm thấy đối tác DT00200' }),
    ).toBeInTheDocument();
    expect(
      within(block).getByText(
        'Hãy quay về danh sách rồi chọn lại. Bạn mở nội dung này từ tin nhắn Lark',
      ),
    ).toBeInTheDocument();
    expect(within(block).getByRole('link', { name: 'Về Trang chủ' })).toBeInTheDocument();
  });

  it('shows the block screen to someone without a company, whose way home is their profile', async () => {
    const { router } = renderApp(open({ result: ENoticeOpening.Forbidden, path: null }), {
      activeCompany: null,
    });

    const block = await screen.findByRole('alert');
    await userEvent.click(within(block).getByRole('link', { name: 'Về Trang chủ' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/profile'));
  });
});
