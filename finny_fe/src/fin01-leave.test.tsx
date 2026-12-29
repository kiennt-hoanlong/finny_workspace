import { EApiErrorCode } from '@finny/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  employeeDetailFixture,
  FIN01_CELLS,
  FIN01_LEADS_AWAY,
  myProfileFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  serveEditableRoles,
  serveEmployees,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const LEAVE_CELLS = 'Thay đổi chưa lưu sẽ mất. Vẫn rời đi?';
const PROFILE = '/profile';
const ROLES = '/system/roles';
const CATALOGS = '/catalogs';

let writes: string[];
const recordWrite = ({ request }: { request: Request }): void => {
  if (request.method !== 'GET') writes.push(new URL(request.url).pathname);
};

const openPage = (route: string, history = [CATALOGS]) => {
  serveEditableRoles();
  const app = renderFin02App({ routes, route, history, permissions: FIN01_CELLS });
  const goBack = async (): Promise<void> => act(async () => app.router.navigate(-1));
  const path = (): string => app.router.state.location.pathname;
  return { ...app, goBack, path };
};

const clickMenu = async (name: string): Promise<void> => {
  const menu = screen.getByRole('navigation', { name: 'Menu chính' });
  await userEvent.click(within(menu).getByRole('link', { name }));
};

/** The only dialog on screen but the form it is over, which must be `question`. */
const answer = async (name: string, question = LEAVE): Promise<void> => {
  const dialog = await screen.findByRole('dialog', { name: question });
  expect(screen.getAllByRole('button', { name: 'Ở lại' })).toHaveLength(1);
  await userEvent.click(within(dialog).getByRole('button', { name }));
  await waitFor(() => expect(dialog).not.toBeInTheDocument());
};

/** Whether the browser would show its own warning on F5 or on closing the tab. */
const isUnloadHeld = (): boolean =>
  !fireEvent(window, new Event('beforeunload', { cancelable: true }));

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  writes = [];
  server.events.on('request:start', recordWrite);
});

afterEach(() => {
  server.events.removeListener('request:start', recordWrite);
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('the profile while it is left (TC-05)', () => {
  const phoneBox = async () => screen.findByLabelText('Số điện thoại');

  it('H22 the phone typed is asked about on every way out, and nothing once saved', async () => {
    const { goBack, path } = openPage(PROFILE);
    await waitFor(async () => expect(await phoneBox()).toHaveValue(myProfileFixture.phone));
    expect(isUnloadHeld()).toBe(false);
    await userEvent.clear(await phoneBox());
    await userEvent.type(await phoneBox(), '0987 111 222');

    expect(isUnloadHeld()).toBe(true);
    await clickMenu('Tổng quan');
    await answer('Ở lại');
    await goBack();
    await answer('Ở lại');
    expect(path()).toBe(PROFILE);
    expect(await phoneBox()).toHaveValue('0987 111 222');

    const saved = { ...myProfileFixture, phone: '0987 111 222' };
    server.use(
      http.patch('*/api/backend/me/profile', () => HttpResponse.json(saved)),
      http.get('*/api/backend/me/profile', () => HttpResponse.json(saved)),
    );
    await press('Lưu');
    await waitFor(() => expect(isUnloadHeld()).toBe(false));
    await goBack();
    await waitFor(() => expect(path()).toBe(CATALOGS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  const typePassword = async (): Promise<HTMLElement> => {
    await press('Đổi mật khẩu');
    const box = screen.getByLabelText('Mật khẩu hiện tại');
    await userEvent.type(box, 'a');
    return box;
  };

  it('E10 the change of password over it asks on Back, and on F5', async () => {
    const { goBack, path } = openPage(PROFILE);
    const box = await typePassword();
    expect(isUnloadHeld()).toBe(true);

    await goBack();
    await answer('Ở lại');
    expect(path()).toBe(PROFILE);
    expect(box).toHaveValue('a');

    await goBack();
    await answer('Vẫn rời đi');
    await waitFor(() => expect(path()).toBe(CATALOGS));
    expect(writes).toEqual([]);
  });

  it('E17 Back to the profile again keeps the dialog and what was typed', async () => {
    const { goBack, path } = openPage(PROFILE, [CATALOGS, PROFILE]);
    const box = await typePassword();

    await goBack();

    expect(path()).toBe(PROFILE);
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    expect(box).toBeInTheDocument();
    expect(box).toHaveValue('a');
  });
});

describe('the change of a temporary password (TC-05 E16)', () => {
  const row = FIN01_LEADS_AWAY.find(({ name }) => name === 'Đổi mật khẩu tạm');
  if (!row) throw new Error('No row for the temporary password');

  it('asks on Back and on F5, and "Ở lại" keeps what was typed', async () => {
    const { route, permissions, user, fill } = row;
    const { router } = renderFin02App({ routes, route, history: ['/'], permissions, user });
    await fill();
    expect(isUnloadHeld()).toBe(true);

    await act(async () => router.navigate(-1));
    await answer('Ở lại');

    expect(router.state.location.pathname).toBe(route);
    expect(screen.getByLabelText('Mật khẩu hiện tại')).toHaveValue('old-password1');
    expect(writes).toEqual([]);
  });
});

describe('the matrix of a role with cells not saved (TC-08)', () => {
  const COUNT = 'Có 1 ô quyền của vai trò Kế toán chưa lưu.';
  const list = () => within(screen.getByRole('navigation', { name: 'Vai trò' }));
  const switchCell = async (): Promise<HTMLElement> => {
    await screen.findByRole('navigation', { name: 'Vai trò' });
    await userEvent.click(await list().findByRole('button', { name: 'Kế toán' }));
    const grid = await screen.findByRole('table', { name: 'Kế toán' });
    const box = within(grid).getByRole('checkbox', { name: 'Tạo, Kết nối hệ thống' });
    await userEvent.click(box);
    return box;
  };

  it('H53 the menu, Back and F5 ask in the words of 5a, with the number of cells', async () => {
    const { goBack, path } = openPage(ROLES);
    const box = await switchCell();
    expect(isUnloadHeld()).toBe(true);

    await clickMenu('Tổng quan');
    expect(await screen.findByText(COUNT)).toBeInTheDocument();
    await answer('Ở lại', LEAVE_CELLS);
    await goBack();
    expect(await screen.findByText(COUNT)).toBeInTheDocument();
    await answer('Ở lại', LEAVE_CELLS);
    expect(path()).toBe(ROLES);
    expect(box).toBeChecked();

    await goBack();
    await answer('Rời trang', LEAVE_CELLS);
    await waitFor(() => expect(path()).toBe(CATALOGS));
    expect(writes).toEqual([]);
  });

  it('H53 Back while another role is asked about: one question, and staying keeps both', async () => {
    const { goBack, path } = openPage(ROLES);
    const box = await switchCell();
    await userEvent.click(list().getByRole('button', { name: 'Quản lý' }));
    expect(await screen.findByText(COUNT)).toBeInTheDocument();

    await goBack();

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await answer('Ở lại', LEAVE_CELLS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(path()).toBe(ROLES);
    expect(box).toBeChecked();
  });

  it('E102 "Hủy" asks before it drops the cells, and stays on the page', async () => {
    const { path } = openPage(ROLES);
    const box = await switchCell();

    await press('Hủy');
    await answer('Ở lại');
    expect(box).toBeChecked();

    await press('Hủy');
    await answer('Vẫn rời đi');
    expect(box).not.toBeChecked();
    expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument();
    expect(path()).toBe(ROLES);
    expect(writes).toEqual([]);
  });
});

describe('the resignation of an employee, warned about (TC-09 H87)', () => {
  it('"Sửa lại" goes back to the date and asks nothing; "Hủy" then asks', async () => {
    serveEmployees();
    openPage(`/system/employees/${employeeDetailFixture.id}`);
    server.use(
      http.post('*/api/backend/employees/:id/resignation', () =>
        HttpResponse.json(
          { code: EApiErrorCode.ResignationDateFar, mentions: ['2027-06-20'] },
          { status: 409 },
        ),
      ),
    );
    await press('Ghi nhận nghỉ việc');
    const form = await screen.findByRole('dialog');
    const date = within(form).getByLabelText('Ngày nghỉ việc');
    await userEvent.type(date, '20/06/2027');
    await press('Lưu', form);

    await press('Sửa lại', form);

    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    expect(date).toHaveValue('20/06/2027');
    await press('Hủy', form);
    await answer('Vẫn rời đi');
    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(writes).toHaveLength(1);
  });
});
