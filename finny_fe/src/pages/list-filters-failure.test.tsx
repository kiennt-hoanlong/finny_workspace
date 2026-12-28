import { useState } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
} from '@finny/shared';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { useSessionQuery } from '@/features/auth';
import {
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  userFiltersFixture,
  userPageFixture,
} from '@/test-utils';

import { AccessReviewPage } from './access-review-page';
import { SessionsPage } from './sessions-page';
import { UsersPage } from './users-page';

import type { ComponentType } from 'react';

const VIEW = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const UNEXPECTED =
  'Hệ thống gặp lỗi, mã tra cứu req-9. Hãy thử lại hoặc gửi mã này cho quản trị viên';

interface IListPage {
  Page: ComponentType;
  listPath: string;
  filtersPath: string;
  list: () => Response;
  filters: () => Response;
  /** A filter whose options the server names, one of them, and the address that chooses it. */
  label: string;
  option: string;
  prefix: string;
  search: string;
  /** The parameter of the list that filter sends. */
  param: string;
}

const USERS: IListPage = {
  Page: UsersPage,
  listPath: '*/api/backend/users',
  filtersPath: '*/api/backend/users/filters',
  list: () => HttpResponse.json(userPageFixture),
  filters: () => HttpResponse.json(userFiltersFixture),
  label: 'Lọc theo phòng ban',
  option: 'Phòng ban: Bộ phận QC',
  prefix: 'Phòng ban',
  search: '?departmentId=d-qc',
  param: 'departmentId',
};
const REVIEW: IListPage = {
  Page: AccessReviewPage,
  listPath: '*/api/backend/access-review',
  filtersPath: '*/api/backend/access-review/filters',
  list: () =>
    HttpResponse.json({
      success: true,
      data: [],
      meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
    }),
  filters: () =>
    HttpResponse.json({
      success: true,
      data: {
        companies: [{ id: mindraFixture.id, name: mindraFixture.name }],
        roles: [{ role: ECompanyRole.Requester, name: 'Người lập phiếu' }],
      },
    }),
  label: 'Pháp nhân',
  option: 'Pháp nhân: Mindra',
  prefix: 'Pháp nhân',
  search: `?companyId=${mindraFixture.id}`,
  param: 'companyId',
};
/** Its filter is a lookup over the people whose sessions the viewer sees. */
const SESSIONS: IListPage = {
  Page: SessionsPage,
  listPath: '*/api/backend/access-review/sessions',
  filtersPath: '*/api/backend/access-review/sessions/filters',
  list: REVIEW.list,
  filters: () =>
    HttpResponse.json({
      success: true,
      data: { users: [{ id: 'u-lan', name: 'Phạm Thị Lan', email: 'qc@mindra.vn' }] },
    }),
  label: 'Người dùng',
  option: 'Phạm Thị Lan',
  prefix: 'Người dùng',
  search: '?userId=u-lan',
  param: 'userId',
};

const failWith500 = () =>
  HttpResponse.json({ code: 'INTERNAL_ERROR', requestId: 'req-9' }, { status: 500 });
const loseConnection = () => HttpResponse.error();

/** An answer the test gives when it is ready. */
const hold = (response: () => Response) => {
  let release: () => void = () => undefined;
  const answer = new Promise<Response>((resolve) => {
    release = () => resolve(response());
  });
  return { answer: () => answer, release: () => release() };
};

/** A page opened by the test, once the session is read. */
const Opener = ({ Page }: { Page: ComponentType }) => {
  const isSignedIn = useSessionQuery().data != null;
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen) return <Page />;
  return isSignedIn ? (
    <button onClick={() => setIsOpen(true)} type="button">
      open
    </button>
  ) : null;
};

const openPage = async (
  page: IListPage,
  answers: { list?: () => Response; filters?: () => Response | Promise<Response> },
  { search = '', isOffline = false } = {},
) => {
  const state = { list: page.list, filters: page.filters as () => Response | Promise<Response> };
  Object.assign(state, answers);
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: mindraFixture,
        permissions: [VIEW],
      }),
    ),
    http.get(page.filtersPath, () => state.filters()),
    http.get(page.listPath, ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return state.list();
    }),
  );
  const { queryClient } = renderWithProviders(<Opener Page={page.Page} />, {
    locale: 'vi',
    searchParams: search,
    hasUrlMemory: true,
  });
  const open = await screen.findByRole('button', { name: 'open' });
  if (isOffline) onlineManager.setOnline(false);
  await userEvent.click(open);
  await screen.findByRole('heading', { level: 1 });
  return { state, requests, queryClient };
};

const filter = ({ label }: IListPage): HTMLElement => screen.getByRole('combobox', { name: label });
const expectOption = async (page: IListPage): Promise<void> => {
  await waitFor(() => expect(filter(page)).toBeEnabled());
  await userEvent.click(filter(page));
  expect(await screen.findByRole('option', { name: page.option })).toBeInTheDocument();
};
const findAlert = async (sentence: string): Promise<HTMLElement> => {
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent(sentence);
  return alert;
};
const pressIn = async (alert: HTMLElement, name: string): Promise<void> =>
  userEvent.click(within(alert).getByRole('button', { name }));
const expectNoAlert = async (): Promise<void> =>
  waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());

describe.each([
  ['Người dùng (US-06 E47)', USERS],
  ['Rà soát quyền (US-08 E92)', REVIEW],
])('the filters of %s that cannot be read', (_name, page) => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('says why the server failed, keeps the button in focus while it reads again, and goes', async () => {
    const { state } = await openPage(page, { filters: failWith500 });
    const alert = await findAlert(UNEXPECTED);
    expect(filter(page)).toBeDisabled();
    const { answer, release } = hold(page.filters);
    state.filters = answer;

    await pressIn(alert, 'Thử lại');

    const button = within(await findAlert(UNEXPECTED)).getByRole('button', { name: 'Thử lại' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveFocus();
    release();
    await expectNoAlert();
    await expectOption(page);
  });

  it('says once that the connection is lost when the page opens offline, until the filters are read', async () => {
    const { answer, release } = hold(page.filters);
    await openPage(page, { filters: answer }, { isOffline: true });
    await findAlert(CONNECTION_LOST);
    expect(screen.getAllByRole('button', { name: 'Tải lại' })).toHaveLength(1);

    act(() => onlineManager.setOnline(true));

    // The list is back first: the sentence is then that of the filters, which are still being read.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tải lại' })).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );
    await findAlert(CONNECTION_LOST);
    release();
    await expectNoAlert();
    await expectOption(page);
  });

  it('says once that the connection is lost for the list as well, and reads both again', async () => {
    const { state } = await openPage(page, { list: loseConnection, filters: loseConnection });
    const alert = await findAlert(CONNECTION_LOST);
    expect(screen.getAllByRole('button', { name: 'Tải lại' })).toHaveLength(1);
    state.list = page.list;
    state.filters = page.filters;

    await pressIn(alert, 'Tải lại');

    await expectNoAlert();
    await expectOption(page);
  });

  it('says so itself when the connection is lost for the filters alone', async () => {
    await openPage(page, { filters: loseConnection });

    const alert = await findAlert(CONNECTION_LOST);
    expect(within(alert).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });

  it('says so itself when the list failed for another reason', async () => {
    await openPage(page, { list: failWith500, filters: loseConnection });

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));

    const sentences = screen.getAllByRole('alert').map((alert) => alert.textContent);
    expect(sentences.filter((sentence) => sentence.includes(CONNECTION_LOST))).toHaveLength(1);
  });

  it('says that the connection is lost when it is read again offline, until it is answered', async () => {
    const { state } = await openPage(page, { filters: failWith500 });
    const alert = await findAlert(UNEXPECTED);
    const { answer, release } = hold(page.filters);
    state.filters = answer;
    act(() => onlineManager.setOnline(false));

    await pressIn(alert, 'Thử lại');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(CONNECTION_LOST));
    act(() => onlineManager.setOnline(true));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Tải lại' })).toHaveAttribute(
        'aria-disabled',
        'true',
      ),
    );
    await findAlert(CONNECTION_LOST);
    release();
    await expectNoAlert();
  });

  it('keeps the options already read when reading them again fails, and says so (lesson L-029)', async () => {
    const { state, queryClient } = await openPage(page, {});
    await expectOption(page);
    await userEvent.keyboard('{Escape}');
    state.filters = failWith500;

    await act(async () => queryClient.invalidateQueries());

    const alert = await findAlert(UNEXPECTED);
    await expectOption(page);
    await userEvent.keyboard('{Escape}');
    state.filters = page.filters;
    await pressIn(alert, 'Thử lại');
    await expectNoAlert();
  });

  it('shows that the address narrows the list, and lets go of it', async () => {
    const { requests } = await openPage(page, { filters: failWith500 }, { search: page.search });
    await findAlert(UNEXPECTED);
    expect(filter(page)).toHaveTextContent(`${page.prefix}: —`);
    expect(requests.at(-1)?.has(page.param)).toBe(true);

    await userEvent.click(filter(page));
    await userEvent.click(screen.getByRole('option', { name: `${page.prefix}: Tất cả` }));

    await waitFor(() => expect(requests.at(-1)?.has(page.param)).toBe(false));
    expect(filter(page)).toHaveTextContent(`${page.prefix}: Tất cả`);
    expect(filter(page)).toHaveFocus();
    expect(filter(page)).toBeEnabled();
  });

  it('adds no sentence to a refusal', async () => {
    let reads = 0;
    await openPage(page, {
      filters: () => {
        reads += 1;
        return HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
      },
    });
    await waitFor(() => expect(reads).toBe(1));
    await waitFor(() => expect(document.querySelector('[aria-busy="true"]')).toBeNull());

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe.each([
  ['Người dùng (US-06 E48)', USERS],
  ['Rà soát quyền (US-08 E93)', REVIEW],
  ['Phiên đăng nhập (US-08 E93)', SESSIONS],
])('%s, when the list and its filters fail for two reasons', (_name, page) => {
  it('says that the connection is lost for the list, whatever happened to the filters', async () => {
    await openPage(page, { list: loseConnection, filters: failWith500 });

    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));

    const [ofFilters, ofList] = screen.getAllByRole('alert');
    expect(ofFilters).toHaveTextContent(UNEXPECTED);
    expect(ofList).toHaveTextContent(CONNECTION_LOST);
    expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });
});

describe('the people of Phiên đăng nhập that cannot be read (US-08 E94)', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('says why without the filter being opened, until they are read again', async () => {
    const { state } = await openPage(SESSIONS, { filters: failWith500 });
    const alert = await findAlert(UNEXPECTED);
    expect(await screen.findByText('Không có phiên nào đang mở')).toBeInTheDocument();
    const { answer, release } = hold(SESSIONS.filters);
    state.filters = answer;

    await pressIn(alert, 'Thử lại');

    await findAlert(UNEXPECTED);
    release();
    await expectNoAlert();
  });

  it('says so when the connection is lost for them alone', async () => {
    await openPage(SESSIONS, { filters: loseConnection });

    const alert = await findAlert(CONNECTION_LOST);
    expect(await screen.findByText('Không có phiên nào đang mở')).toBeInTheDocument();
    expect(within(alert).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
    // The open filter tells it in the same words.
    await userEvent.click(filter(SESSIONS));
    expect(await screen.findAllByText(CONNECTION_LOST)).toHaveLength(2);
  });

  it('says once that the connection is lost for the sessions as well, and reads both again', async () => {
    const { state } = await openPage(SESSIONS, { list: loseConnection, filters: loseConnection });
    const alert = await findAlert(CONNECTION_LOST);
    let reads = 0;
    state.list = SESSIONS.list;
    state.filters = () => {
      reads += 1;
      return SESSIONS.filters();
    };

    await pressIn(alert, 'Tải lại');

    await expectNoAlert();
    expect(await screen.findByText('Không có phiên nào đang mở')).toBeInTheDocument();
    expect(reads).toBe(1);
  });

  it('says once that the connection is lost when the page opens offline', async () => {
    await openPage(SESSIONS, {}, { isOffline: true });
    await findAlert(CONNECTION_LOST);

    act(() => onlineManager.setOnline(true));

    await expectNoAlert();
  });

  it('leaves it to the list when the list waits for them', async () => {
    const { state } = await openPage(
      SESSIONS,
      { filters: failWith500 },
      { search: '?userId=u-lan' },
    );
    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    state.filters = SESSIONS.filters;

    await userEvent.click(retry);

    await expectNoAlert();
    await waitFor(() => expect(filter(SESSIONS)).toHaveValue('Người dùng: Phạm Thị Lan'));
  });

  it('keeps the person chosen when reading them again fails, and says so (lesson L-029)', async () => {
    const { state, queryClient } = await openPage(SESSIONS, {}, { search: '?userId=u-lan' });
    await waitFor(() => expect(filter(SESSIONS)).toHaveValue('Người dùng: Phạm Thị Lan'));
    state.filters = failWith500;

    await act(async () => queryClient.invalidateQueries());

    await findAlert(UNEXPECTED);
    expect(filter(SESSIONS)).toHaveValue('Người dùng: Phạm Thị Lan');
  });
});
