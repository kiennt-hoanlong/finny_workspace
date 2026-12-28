import { ESessionDevice, ESessionState } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, server, stubModalDialogs } from '@/test-utils';

import { SessionList } from './session-list';
import { SessionToolbar } from './session-toolbar';

import type { IReviewSession, ISessionReviewUser } from '@finny/shared';

import type { TLocale } from '@/i18n';

const lan: ISessionReviewUser = { id: 'u-lan', name: 'Phạm Thị Lan', email: 'qc@mindra.vn' };
const anh: ISessionReviewUser = { id: 'u-me', name: 'Trung Anh', email: 'quantri@hoanlong.vn' };
const firstAn: ISessionReviewUser = {
  id: 'u-an-1',
  name: 'Nguyễn Văn An',
  email: 'an.a@mindra.vn',
};
const secondAn: ISessionReviewUser = { ...firstAn, id: 'u-an-2', email: 'an.b@mindra.vn' };
/** Holds a role and has never signed in. */
const duc: ISessionReviewUser = { id: 'u-duc', name: 'Đỗ Minh Đức', email: 'kho@hoanlong.vn' };
const USERS = [duc, firstAn, secondAn, lan, anh];

const composeSession = (
  user: ISessionReviewUser,
  change: Partial<IReviewSession> = {},
): IReviewSession => ({
  id: `s-${user.id}`,
  userId: user.id,
  userName: user.name,
  device: ESessionDevice.Computer,
  browser: 'Chrome',
  ip: '27.72.55.14',
  workingCompanyName: 'Mindra',
  startedAt: '2027-01-11T15:15:00.000Z',
  lastActivityAt: '2027-01-12T01:48:00.000Z',
  endsBy: '2027-01-12T02:18:00.000Z',
  state: ESessionState.Open,
  isCurrent: false,
  canEnd: true,
  ...change,
});

const SESSIONS = [
  composeSession(lan),
  composeSession(lan, { id: 's-lan-ended', state: ESessionState.Ended, canEnd: false }),
  composeSession(anh, { isCurrent: true }),
  composeSession(firstAn),
  composeSession(secondAn),
];

interface IRenderOptions {
  users?: ISessionReviewUser[];
  sessions?: IReviewSession[];
  searchParams?: string;
  locale?: TLocale;
  /** The list of people answers 500 until `restoreUsers` is called. */
  areUsersDown?: boolean;
  /** Each answer of the list of sessions waits for this. */
  holdSessions?: (query: URLSearchParams) => Promise<null> | undefined;
}

/** The tab over a backend that filters as the real one does. */
const renderTab = ({
  users = USERS,
  sessions = SESSIONS,
  searchParams = '',
  locale = 'vi',
  areUsersDown = false,
  holdSessions,
}: IRenderOptions = {}) => {
  const requests: URLSearchParams[] = [];
  const url = { search: searchParams };
  let isDown = areUsersDown;
  let userRequests = 0;
  server.use(
    http.get('*/api/backend/access-review/sessions/filters', () => {
      userRequests += 1;
      return isDown
        ? HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'down' }, { status: 500 })
        : HttpResponse.json({ success: true, data: { users } });
    }),
    http.get('*/api/backend/access-review/sessions', async ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      await holdSessions?.(query);
      const rows = sessions.filter(
        ({ userId, state }) =>
          (query.get('userId') ?? userId) === userId && (query.get('state') ?? state) === state,
      );
      return HttpResponse.json({
        success: true,
        data: rows,
        meta: {
          page: Number(query.get('page')),
          limit: 50,
          total: rows.length,
          totalPages: rows.length > 0 ? 1 : 0,
        },
      });
    }),
  );
  renderWithProviders(
    <>
      <SessionToolbar />
      <SessionList
        loading={<p>loading</p>}
        renderError={({ onRetry }) => (
          <button onClick={onRetry} type="button">
            Thử lại
          </button>
        )}
      />
    </>,
    {
      locale,
      searchParams,
      hasUrlMemory: true,
      onUrlUpdate: ({ queryString }) => {
        url.search = queryString;
      },
    },
  );
  return {
    requests,
    countRequests: () => requests.length + userRequests,
    getUrl: () => new URLSearchParams(url.search),
    restoreUsers: () => {
      isDown = false;
    },
  };
};

const findField = async (name = 'Người dùng') => screen.findByRole('combobox', { name });

/** Waits until the field shows this text, of the person chosen or as its placeholder. */
const expectFieldToShow = async (text: string, name?: string) => {
  const field = await findField(name);
  await waitFor(() => {
    const shown = field.getAttribute('value') === '' ? 'placeholder' : 'value';
    expect(field).toHaveAttribute(shown, text);
  });
};

/** Opens the list once the people are loaded. */
const openList = async (name?: string) => {
  const field = await findField(name);
  await userEvent.click(field);
  await within(screen.getByRole('listbox')).findAllByRole('option');
  return field;
};

/** The rows of the open list, each as its two cells: name, email. */
const readOptions = () =>
  within(screen.getByRole('listbox'))
    .queryAllByRole('option')
    .map((option) => [...option.children].map((cell) => cell.textContent));

const toCells = ({ name, email }: ISessionReviewUser) => [name, email];

const pick = async (email: string) => userEvent.click(screen.getByText(email));

const pickAll = async () =>
  userEvent.click(within(screen.getByRole('listbox')).getByText('Tất cả'));

/** Names in the first column of the table of sessions. */
const readNames = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent);

describe('SessionUserFilter (TASK-1318)', () => {
  beforeAll(() => {
    stubModalDialogs();
    // jsdom has no layout: the lookup scrolls its active row into view.
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('stands before the state filter and keeps everyone by default (US-08 H40)', async () => {
    const { requests } = renderTab();
    await screen.findByRole('table');

    await expectFieldToShow('Người dùng: Tất cả');
    const names = screen
      .getAllByRole('combobox')
      .slice(0, 2)
      .map((field) => field.getAttribute('aria-label'));
    expect(names).toEqual(['Người dùng', 'Trạng thái']);
    expect(readNames()).toHaveLength(4);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.get('state')).toBe(ESessionState.Open);
    expect(requests[0]?.has('userId')).toBe(false);
  });

  it('finds someone by part of their name and lists only their sessions (US-08 H41)', async () => {
    const { requests, countRequests, getUrl } = renderTab();
    await screen.findByRole('table');
    const field = await openList();
    expect(screen.getByText('Họ và tên')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
    const before = countRequests();

    await userEvent.type(field, 'pham thi');

    expect(readOptions()).toEqual([toCells(lan)]);
    expect(countRequests()).toBe(before);

    await pick(lan.email);

    await expectFieldToShow('Người dùng: Phạm Thị Lan');
    await waitFor(() => expect(readNames()).toEqual([lan.name]));
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Đang mở');
    expect(getUrl().get('userId')).toBe(lan.id);
    expect(requests.at(-1)?.get('userId')).toBe(lan.id);
    expect(requests.at(-1)?.get('state')).toBe(ESessionState.Open);
  });

  it('lists the sessions of the viewer themself (US-08 H44)', async () => {
    renderTab();
    await openList();

    await pick(anh.email);

    await waitFor(() => expect(readNames()).toEqual(['Trung Anh (bạn)']));
  });

  it('goes back to everyone with "Tất cả", first in the list (US-08 H45)', async () => {
    const { requests, getUrl } = renderTab({ searchParams: `?userId=${lan.id}` });
    await expectFieldToShow('Người dùng: Phạm Thị Lan');
    await openList();
    expect(readOptions()[0]).toEqual(['Tất cả', '']);

    await pickAll();

    await expectFieldToShow('Người dùng: Tất cả');
    await waitFor(() => expect(readNames()).toHaveLength(4));
    expect(getUrl().has('userId')).toBe(false);
    expect(requests.at(-1)?.has('userId')).toBe(false);
  });

  it('goes back to page 1 when someone is chosen (US-08 E52)', async () => {
    const { requests, getUrl } = renderTab({ searchParams: '?page=2' });
    await screen.findByRole('table');
    expect(requests.at(-1)?.get('page')).toBe('2');
    await openList();

    await pick(lan.email);

    await waitFor(() => expect(requests.at(-1)?.get('userId')).toBe(lan.id));
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(getUrl().has('page')).toBe(false);
  });

  it('keeps the person when the state changes (US-08 E53)', async () => {
    const { requests } = renderTab({ searchParams: `?userId=${lan.id}` });
    await screen.findByRole('table');
    const chooseState = async (label: string) => {
      await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
      await userEvent.click(screen.getByRole('option', { name: `Trạng thái: ${label}` }));
    };

    await chooseState('Đã kết thúc');

    await waitFor(() => expect(requests.at(-1)?.get('state')).toBe(ESessionState.Ended));
    expect(requests.at(-1)?.get('userId')).toBe(lan.id);
    await expectFieldToShow('Người dùng: Phạm Thị Lan');

    await chooseState('Tất cả');

    await waitFor(() => expect(requests.at(-1)?.has('state')).toBe(false));
    expect(requests.at(-1)?.get('userId')).toBe(lan.id);
    await waitFor(() => expect(readNames()).toEqual([lan.name, lan.name]));
    await expectFieldToShow('Người dùng: Phạm Thị Lan');
  });

  it('says nothing matches for someone without an open session (US-08 E54)', async () => {
    renderTab();
    await openList();

    await pick(duc.email);

    expect(await screen.findByText('Không có dòng nào khớp điều kiện tìm, lọc')).toBeVisible();
    expect(screen.queryByText('Không có phiên nào đang mở')).not.toBeInTheDocument();
  });

  it.each([ESessionState.Expired, 'ALL'])(
    'says nothing matches for the state %s alone (US-08 E55)',
    async (state) => {
      renderTab({ sessions: [], searchParams: `?state=${state}` });

      expect(await screen.findByText('Không có dòng nào khớp điều kiện tìm, lọc')).toBeVisible();
    },
  );

  it('still says no session is open when nothing is filtered (US-08 E56)', async () => {
    renderTab({ sessions: [] });

    expect(await screen.findByText('Không có phiên nào đang mở')).toBeVisible();
    expect(screen.queryByText('Không có dòng nào khớp điều kiện tìm, lọc')).not.toBeInTheDocument();
  });

  it('loads, and says nothing of the new filter, while an empty list gives way to it (US-08 E54, H45)', async () => {
    const held = Promise.withResolvers<null>();
    const { requests } = renderTab({
      searchParams: `?userId=${duc.id}`,
      holdSessions: (query) => (query.has('userId') ? undefined : held.promise),
    });
    await screen.findByText('Không có dòng nào khớp điều kiện tìm, lọc');
    await openList();

    await pickAll();

    await waitFor(() => expect(requests.at(-1)?.has('userId')).toBe(false));
    expect(screen.queryByText('Không có phiên nào đang mở')).not.toBeInTheDocument();
    expect(screen.getByText('loading')).toBeInTheDocument();

    held.resolve(null);
    await waitFor(() => expect(readNames()).toHaveLength(4));
  });

  it('finds by a name in any case and by part of an email (US-08 E57)', async () => {
    renderTab();
    const field = await openList();

    await userEvent.type(field, 'ĐỖ MINH');
    expect(readOptions()).toEqual([toCells(duc)]);

    await userEvent.clear(field);
    await userEvent.type(field, 'KHO@');
    expect(readOptions()).toEqual([toCells(duc)]);
  });

  it('says nobody matches and keeps the choice made before (US-08 E58)', async () => {
    const { requests, getUrl } = renderTab();
    const field = await openList();
    await pick(lan.email);
    await waitFor(() => expect(readNames()).toEqual([lan.name]));
    const before = requests.length;

    await userEvent.click(field);
    await userEvent.type(field, ' zzz');

    expect(readOptions()).toEqual([]);
    expect(
      screen.getByText('Không tìm thấy người dùng phù hợp. Hãy thử từ khóa khác'),
    ).toBeInTheDocument();

    await userEvent.click(document.body);

    await expectFieldToShow('Người dùng: Phạm Thị Lan');
    expect(getUrl().get('userId')).toBe(lan.id);
    expect(requests).toHaveLength(before);

    await userEvent.click(field);
    await userEvent.clear(field);
    await userEvent.type(field, '   ');
    expect(readOptions()).toEqual(expect.arrayContaining(USERS.map(toCells)));
  });

  it('finds the last of sixty people (US-08 E59)', async () => {
    const users = Array.from({ length: 60 }, (_, index) => ({
      id: `u-${index}`,
      name: `Người ${String(index).padStart(2, '0')}`,
      email: `nguoi-${index}@mindra.vn`,
    }));
    const { requests } = renderTab({ users });
    const field = await openList();
    expect(readOptions()).toHaveLength(61);

    await userEvent.type(field, 'nguoi 59');
    expect(readOptions()).toEqual([['Người 59', 'nguoi-59@mindra.vn']]);
    await userEvent.keyboard('{Enter}');

    await expectFieldToShow('Người dùng: Người 59');
    await waitFor(() => expect(requests.at(-1)?.get('userId')).toBe('u-59'));
  });

  it('opens filtered from the URL, never listing everyone first (US-08 E60)', async () => {
    const { requests } = renderTab({ searchParams: `?userId=${lan.id}` });

    await screen.findByRole('table');

    expect(readNames()).toEqual([lan.name]);
    await expectFieldToShow('Người dùng: Phạm Thị Lan');
    expect(requests.map((query) => query.get('userId'))).toEqual([lan.id]);
  });

  it('tells two people of one name apart by their email (US-08 E66)', async () => {
    const { requests } = renderTab();
    const field = await openList();

    await userEvent.type(field, 'nguyen van an');
    expect(readOptions()).toEqual([toCells(firstAn), toCells(secondAn)]);
    await pick(secondAn.email);

    await waitFor(() => expect(requests.at(-1)?.get('userId')).toBe(secondAn.id));
    await waitFor(() => expect(readNames()).toEqual([secondAn.name]));
    expect(field).toHaveAttribute('title', 'Nguyễn Văn An · an.b@mindra.vn');
  });

  it('speaks English (US-08 E68)', async () => {
    renderTab({ locale: 'en' });
    await expectFieldToShow('User: All', 'User');
    await openList('User');
    expect(screen.getByText('Full name')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();

    await pick(duc.email);

    expect(await screen.findByText('No rows match the search and filters')).toBeVisible();
  });

  it.each(['abc', '7b0f3c52-6a2b-4d7e-9a55-0c1f5a3d9e10'])(
    'takes the user "%s" of the URL, whom it cannot offer, as everyone (US-08 R25)',
    async (userId) => {
      const { requests } = renderTab({ searchParams: `?userId=${userId}` });

      await screen.findByRole('table');

      expect(readNames()).toHaveLength(4);
      await expectFieldToShow('Người dùng: Tất cả');
      expect(requests.map((query) => query.has('userId'))).toEqual([false]);
    },
  );

  it('still lists the sessions when the people cannot be read, and says so in the filter (US-08 R31)', async () => {
    renderTab({ areUsersDown: true });
    await screen.findByRole('table');
    expect(readNames()).toHaveLength(4);

    await userEvent.click(await findField());

    // Above the list (US-08 E94), and in the open filter.
    expect(await screen.findAllByText('Đã có lỗi xảy ra. Vui lòng thử lại.')).toHaveLength(2);
    expect(readOptions()).toEqual([]);
  });

  it('waits for the people a filtered URL needs, and can try again (US-08 R32)', async () => {
    const { requests, restoreUsers } = renderTab({
      searchParams: `?userId=${lan.id}`,
      areUsersDown: true,
    });
    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    expect(requests).toEqual([]);

    restoreUsers();
    await userEvent.click(retry);

    await screen.findByRole('table');
    expect(readNames()).toEqual([lan.name]);
    await expectFieldToShow('Người dùng: Phạm Thị Lan');
    expect(requests.map((query) => query.get('userId'))).toEqual([lan.id]);
  });
});
