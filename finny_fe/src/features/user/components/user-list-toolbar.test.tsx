import { EApiErrorCode, ECompanyRole, EUserAccountStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  renderWithProviders,
  server,
  userFiltersFixture,
  userListItemFixture,
  userPageFixture,
} from '@/test-utils';

import { UserList } from './user-list';
import { UserListToolbar } from './user-list-toolbar';

const FILTERS_PATH = '*/api/backend/users/filters';
const DEPARTMENT = 'Lọc theo phòng ban';
const ROLE = 'Lọc theo vai trò';
const STATUS = 'Lọc theo trạng thái';
const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const UNEXPECTED =
  'Hệ thống gặp lỗi, mã tra cứu req-9. Hãy thử lại hoặc gửi mã này cho quản trị viên';

const failWith500 = () =>
  HttpResponse.json({ code: 'INTERNAL_ERROR', requestId: 'req-9' }, { status: 500 });
const findRow = async (): Promise<HTMLElement> =>
  within(await screen.findByRole('table')).getByRole('link', { name: userListItemFixture.name });
const select = (name: string): HTMLElement => screen.getByRole('combobox', { name });

/** The toolbar over the list; the filters answer as `state.answer` does at the time. */
const renderToolbar = (answer: () => Response | Promise<Response>, searchParams = '') => {
  const state = { answer };
  const requests: URLSearchParams[] = [];
  server.use(
    http.get(FILTERS_PATH, () => state.answer()),
    http.get('*/api/backend/users', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(userPageFixture);
    }),
  );
  renderWithProviders(
    <>
      <UserListToolbar />
      <UserList loading={<p>loading users</p>} renderError={() => <p>list failed</p>} />
    </>,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );
  return { state, requests };
};

/** An answer the test gives when it is ready. */
const hold = () => {
  let release: (response: Response) => void = () => undefined;
  const answer = new Promise<Response>((resolve) => {
    release = resolve;
  });
  return { answer: () => answer, release: (response: Response) => release(response) };
};

describe('UserListToolbar when what its filters offer is not read (E47)', () => {
  it('holds the two filters while they are read, and never calls a filter of the address "Tất cả"', async () => {
    const { answer, release } = hold();
    renderToolbar(answer, '?departmentId=d-qc');
    await findRow();

    expect(select(DEPARTMENT)).toHaveTextContent('Phòng ban: Đang tải…');
    expect(select(ROLE)).toHaveTextContent('Vai trò: Tất cả');
    expect(select(ROLE)).toBeDisabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    release(HttpResponse.json(userFiltersFixture));

    await waitFor(() => expect(select(DEPARTMENT)).toHaveTextContent('Phòng ban: Bộ phận QC'));
    expect(select(ROLE)).toBeEnabled();
  });

  it.each([
    ['the server fails', failWith500, UNEXPECTED, 'Thử lại'],
    ['the connection is lost', () => HttpResponse.error(), CONNECTION_LOST, 'Tải lại'],
  ])(
    'says why when %s, keeps saying it while it reads again, and offers the options after',
    async (_what, fail, sentence, button) => {
      const { state } = renderToolbar(fail);
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(sentence);
      const { answer, release } = hold();
      state.answer = answer;

      await userEvent.click(within(alert).getByRole('button', { name: button }));

      await waitFor(() =>
        expect(screen.getByRole('button', { name: button })).toHaveAttribute(
          'aria-disabled',
          'true',
        ),
      );
      expect(screen.getByRole('alert')).toHaveTextContent(sentence);
      release(HttpResponse.json(userFiltersFixture));
      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
      await userEvent.click(select(DEPARTMENT));
      expect(screen.getByRole('option', { name: 'Phòng ban: Bộ phận QC' })).toBeInTheDocument();
    },
  );

  it('leaves the list, the search and the status in use', async () => {
    const { requests } = renderToolbar(failWith500);
    await screen.findByRole('alert');
    expect(await findRow()).toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox'), 'qc');
    await waitFor(() => expect(requests.at(-1)?.get('q')).toBe('qc'));
    await userEvent.click(select(STATUS));
    await userEvent.click(screen.getByRole('option', { name: 'Trạng thái: Đã khóa' }));

    await waitFor(() => expect(requests.at(-1)?.get('status')).toBe(EUserAccountStatus.Locked));
    expect(await findRow()).toBeInTheDocument();
  });

  it('shows that the address narrows the list when the names cannot be read, and lets go of it', async () => {
    const { requests } = renderToolbar(
      failWith500,
      `?departmentId=d-qc&role=${ECompanyRole.Manager}`,
    );
    await screen.findByRole('alert');

    expect(select(DEPARTMENT)).toHaveTextContent('Phòng ban: —');
    expect(select(ROLE)).toHaveTextContent('Vai trò: —');
    await userEvent.click(select(DEPARTMENT));
    await userEvent.click(screen.getByRole('option', { name: 'Phòng ban: Tất cả' }));

    await waitFor(() => expect(requests.at(-1)?.has('departmentId')).toBe(false));
    expect(requests.at(-1)?.get('role')).toBe(ECompanyRole.Manager);
    expect(select(DEPARTMENT)).toHaveTextContent('Phòng ban: Tất cả');
  });

  it('does not call a department "Tất cả" that is none of those offered', async () => {
    renderToolbar(() => HttpResponse.json(userFiltersFixture), '?departmentId=d-gone');

    await waitFor(() => expect(select(DEPARTMENT)).toHaveTextContent('Phòng ban: —'));
    expect(select(ROLE)).toHaveTextContent('Vai trò: Tất cả');
  });

  it('never speaks of a change when the answer is late: nothing was being saved (lesson L-012)', async () => {
    renderToolbar(() =>
      HttpResponse.json({ code: 'INTERNAL_ERROR', requestId: 'req-9' }, { status: 504 }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(UNEXPECTED);
  });

  it.each([EApiErrorCode.PermissionDenied, EApiErrorCode.ResignedProfileOnly])(
    'adds no sentence to a refusal, which leads away from the page: %s',
    async (code) => {
      let reads = 0;
      renderToolbar(() => {
        reads += 1;
        return HttpResponse.json({ code }, { status: 403 });
      });
      await findRow();
      await waitFor(() => expect(reads).toBe(1));
      await waitFor(() => expect(select(DEPARTMENT)).toBeDisabled());

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );
});
