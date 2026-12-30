import { EApiErrorCode, EPermissionAction } from '@finny/shared';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  answerReads,
  companyDetailFixture,
  companyRolesFixture,
  createdUserFixture,
  departmentTreeFixture,
  employeeDetailFixture,
  failReads,
  FIN01_CELLS,
  FIN01_FORMS,
  FIN01_LEADS_AWAY,
  fin03Cells,
  hoanLongFixture,
  holdWrites,
  mindraFixture,
  myProfileFixture,
  partnerFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  rereadScreen,
  serveEditableRoles,
  serveEmployees,
  server,
  sessionUserFixture,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
  typeIn,
  userDetailFixture,
} from '@/test-utils';

import { routes } from './router';

import type { TPermissionCode } from '@finny/shared';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const LOG_OUT = 'Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?';
const SWITCH = 'Dữ liệu chưa lưu sẽ mất. Vẫn chuyển pháp nhân?';
const NOT_SAVED =
  'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại';
const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const CATALOGS = '/catalogs';
const ROLES = '/system/roles';
const PROFILE = '/profile';
const EMPLOYEE = `/system/employees/${employeeDetailFixture.id}`;

let writes: string[];
const recordWrite = ({ request }: { request: Request }): void => {
  if (request.method !== 'GET') writes.push(new URL(request.url).pathname);
};

const openPage = (route: string, permissions: TPermissionCode[] = FIN01_CELLS) => {
  const app = renderFin02App({ routes, route, history: ['/', CATALOGS], permissions });
  const path = (): string => app.router.state.location.pathname;
  const go = async (delta: number): Promise<void> => act(async () => app.router.navigate(delta));
  return { ...app, path, go };
};

const findDialog = async (name: string | RegExp): Promise<HTMLElement> =>
  screen.findByRole('dialog', { name });

const answerLeave = async (name: 'Ở lại' | 'Vẫn rời đi'): Promise<void> =>
  press(name, await findDialog(LEAVE));

const clickMenu = async (name: string): Promise<void> => {
  const menu = screen.getByRole('navigation', { name: 'Menu chính' });
  await userEvent.click(within(menu).getByRole('link', { name }));
};

const noDialog = async (): Promise<void> =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

/** "Kế toán" with one more cell switched, which it gives. */
const switchCell = async (): Promise<HTMLElement> => {
  const list = await screen.findByRole('navigation', { name: 'Vai trò' });
  await userEvent.click(await within(list).findByRole('button', { name: 'Kế toán' }));
  const grid = await screen.findByRole('table', { name: 'Kế toán' });
  const box = within(grid).getByRole('checkbox', { name: 'Tạo, Kết nối hệ thống' });
  await userEvent.click(box);
  return box;
};

/** The phone on "Hồ sơ của tôi" with something typed, which it gives. */
const typePhone = async (): Promise<HTMLElement> => {
  const phone = await screen.findByLabelText('Số điện thoại');
  await waitFor(() => expect(phone).toHaveValue(myProfileFixture.phone));
  await userEvent.clear(phone);
  await userEvent.type(phone, '0987 111 222');
  return phone;
};

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
  writes = [];
  server.events.on('request:start', recordWrite);
});

afterEach(() => {
  server.events.removeListener('request:start', recordWrite);
  onlineManager.setOnline(true);
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('a form that opens another page, saved slowly (TC-06 E62, TC-07 E37, TC-09 E82)', () => {
  const SAVED: Record<string, object> = {
    'Thêm người dùng': createdUserFixture,
    'Thêm pháp nhân': companyDetailFixture,
    'Thêm nhân viên': employeeDetailFixture,
  };
  const rows = FIN01_LEADS_AWAY.filter(({ name }) => name in SAVED);

  /** Filled in and sent, not answered yet. */
  const saveSlowly = async ({ name, route, serve, fill, save }: (typeof rows)[number]) => {
    serve?.();
    const app = openPage(route);
    let answer = (): void => undefined;
    const hold = (): void => {
      const release = holdWrites();
      answer = () => release(SAVED[name] ?? null, 201);
    };
    if (name === 'Thêm người dùng') {
      // Its table row goes on to the dialog of the result: here the save itself is held.
      hold();
      await press('Thêm người dùng');
      await userEvent.type(await screen.findByLabelText('Email'), 'qc@mindra.vn');
      await userEvent.type(screen.getByLabelText('Họ và tên'), 'Trưởng bộ phận QC');
      await press('Lưu');
    } else {
      await fill();
      hold();
      await save();
    }
    await waitFor(() => expect(writes).toHaveLength(1));
    return { ...app, answer: () => answer() };
  };

  it.each(rows)('$name: answered on another page, the user stays there', async (row) => {
    const { path, answer } = await saveSlowly(row);
    await press('Hủy', await screen.findByRole('dialog'));
    await answerLeave('Vẫn rời đi');
    await noDialog();
    await clickMenu('Tổng quan');
    await waitFor(() => expect(path()).toBe('/'));

    answer();
    await settleHistory();

    expect(path()).toBe('/');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writes).toHaveLength(1);
  });

  it.each(rows)('$name: answered while Back asks, it goes where Back leads', async (row) => {
    const { path, go, answer } = await saveSlowly(row);
    await go(-1);
    await findDialog(LEAVE);

    answer();

    await waitFor(() => expect(path()).toBe(CATALOGS));
    await settleHistory();
    expect(path()).toBe(CATALOGS);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writes).toHaveLength(1);
  });
});

describe('a check answered late never opens over something else', () => {
  const REQUEST = 'Đề nghị đổi tài khoản nhận lương';
  const fillRequest = async (): Promise<HTMLElement> => {
    await press('Đề nghị đổi');
    const form = await findDialog(REQUEST);
    await userEvent.click(within(form).getByRole('combobox', { name: 'Ngân hàng' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Vietcombank' }));
    await typeIn('Số tài khoản', '1903456789012')(form);
    await typeIn('Tên chủ tài khoản', 'DANG THU TRANG')(form);
    await typeIn('Lý do', 'Đổi ngân hàng')(form);
    await userEvent.upload(
      within(form).getByLabelText('Giấy tờ ngân hàng'),
      new File(['%PDF'], 'giay-to.pdf', { type: 'application/pdf' }),
    );
    return form;
  };
  const serveDocument = (): void =>
    server.use(
      http.post('*/api/backend/me/payroll-documents', () =>
        HttpResponse.json(
          { storedFileId: 'file-1', fileName: 'giay-to.pdf', byteSize: 4, duplicateOf: null },
          { status: 201 },
        ),
      ),
    );
  const holdCheck = () => {
    const { promise, resolve } = Promise.withResolvers<Response>();
    server.use(http.post('*/api/backend/me/payroll-requests/checks', async () => promise));
    return resolve;
  };

  it.each(['Ở lại', 'Vẫn rời đi'] as const)(
    'TC-09 E83 a payroll request checked while "Hủy" asks: one dialog to answer, then "%s"',
    async (choice) => {
      serveDocument();
      const answerCheck = holdCheck();
      openPage(PROFILE);
      const form = await fillRequest();
      await press('Gửi đề nghị', form);
      await waitFor(() => expect(writes).toHaveLength(2));
      await press('Hủy', form);
      await findDialog(LEAVE);

      answerCheck(new HttpResponse(null, { status: 204 }));
      await settleHistory();

      expect(
        screen.queryByRole('dialog', { name: 'Xác nhận bằng mật khẩu' }),
      ).not.toBeInTheDocument();
      await answerLeave(choice);
      if (choice === 'Ở lại') {
        expect(within(form).getByLabelText('Số tài khoản')).toHaveValue('1903456789012');
        expect(within(form).getByText('giay-to.pdf')).toBeInTheDocument();
      } else {
        await noDialog();
      }
      expect(writes).toHaveLength(2);
    },
  );

  it('TC-08 E103 the summary of cells dropped meanwhile does not open, and saves nothing', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    serveEditableRoles();
    server.use(
      http.post('*/api/backend/roles/:role/matrix/preview', async () => {
        await promise;
        return HttpResponse.json({
          switchedOn: [{ module: 'FIN-04', action: EPermissionAction.Create, isOn: true }],
          switchedOff: [],
          affectedUserCount: 1,
        });
      }),
    );
    openPage(ROLES);
    const box = await switchCell();
    await press('Lưu');
    await waitFor(() => expect(writes).toHaveLength(1));
    await press('Hủy');
    await answerLeave('Vẫn rời đi');
    expect(box).not.toBeChecked();

    resolve(undefined);
    await settleHistory();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument();
    expect(writes).toHaveLength(1);
  });

  it('TC-09 E85 the question before a delete does not open over the form being filled in', async () => {
    serveEmployees();
    const { promise, resolve } = Promise.withResolvers<undefined>();
    server.use(
      http.delete('*/api/backend/employees/:id', async () => {
        await promise;
        return HttpResponse.json(
          { code: 'EMPLOYEE_DELETE_IRREVERSIBLE', mentions: ['NV012', 'Đặng Thu Trang', 'Mindra'] },
          { status: 409 },
        );
      }),
    );
    openPage(EMPLOYEE);
    await press('Xóa');
    await waitFor(() => expect(writes).toHaveLength(1));
    await press('Sửa');
    const form = await findDialog('Sửa hồ sơ NV012');
    const title = await within(form).findByLabelText('Chức danh');
    await userEvent.type(title, ' mới');
    const typed = (title as HTMLInputElement).value;

    resolve(undefined);
    await settleHistory();

    expect(screen.getAllByRole('dialog')).toEqual([form]);
    expect(title).toHaveValue(typed);
    expect(writes).toHaveLength(1);
  });

  it('TC-08 E104 the question of two roles waits until the one about leaving is answered', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    server.use(
      http.post('*/api/backend/users/:id/company-roles/:companyId', async () => {
        await promise;
        return HttpResponse.json(
          { code: EApiErrorCode.DualRoleConfirmationRequired, mentions: ['Kế toán'] },
          { status: 409 },
        );
      }),
    );
    openPage(`/system/users/${userDetailFixture.id}`);
    await press('Gán vai trò');
    const form = await screen.findByRole('dialog');
    await userEvent.click(within(form).getByRole('checkbox', { name: 'Thủ quỹ' }));
    await press('Lưu', form);
    const password = await findDialog('Xác nhận bằng mật khẩu');
    await typeIn('Mật khẩu hiện tại', 'Passw0rd!')(password);
    await press('Xác nhận', password);
    await waitFor(() => expect(writes).toHaveLength(1));
    await press('Đóng', password);
    await press('Hủy', form);
    await findDialog(LEAVE);

    resolve(undefined);
    await settleHistory();

    expect(screen.queryByRole('dialog', { name: 'Được kiêm nhiệm' })).not.toBeInTheDocument();
    await answerLeave('Ở lại');
    expect(await findDialog('Được kiêm nhiệm')).toBeInTheDocument();
  });

  it('TC-09 E86 "Gửi đề nghị" and "Vẫn gửi" keep their words and show that they wait', async () => {
    const expectWaiting = async (form: HTMLElement, name: string): Promise<void> => {
      const button = await within(form).findByRole('button', { name, busy: true });
      expect(button).toBeDisabled();
      expect(button).toHaveTextContent(name);
      expect(button.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
    };
    serveDocument();
    const answerFirst = holdCheck();
    openPage(PROFILE);
    const form = await fillRequest();
    const send = within(form).getByRole('button', { name: 'Gửi đề nghị' });
    expect(send).not.toHaveAttribute('aria-busy', 'true');
    expect(send.querySelector('[aria-hidden="true"]')).not.toBeInTheDocument();

    await userEvent.click(send);
    await expectWaiting(form, 'Gửi đề nghị');

    answerFirst(
      HttpResponse.json(
        { code: 'PAYROLL_ACCOUNT_IN_USE', mentions: ['NV012', 'Mindra'] },
        { status: 409 },
      ),
    );
    const sendAnyway = await within(form).findByRole('button', { name: 'Vẫn gửi' });
    const answerSecond = holdCheck();
    await userEvent.click(sendAnyway);
    await expectWaiting(form, 'Vẫn gửi');

    answerSecond(new HttpResponse(null, { status: 204 }));
    expect(await findDialog('Xác nhận bằng mật khẩu')).toBeInTheDocument();
  });

  describe('Esc on a warning goes back to the form, as "Sửa lại" (TC-09 E84)', () => {
    const expectBackToForm = async (form: HTMLElement): Promise<void> => {
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
      expect(form).toBeInTheDocument();
      await waitFor(() =>
        expect(within(form).queryByRole('button', { name: 'Sửa lại' })).not.toBeInTheDocument(),
      );
      await userEvent.keyboard('{Escape}');
      expect(await findDialog(LEAVE)).toBeInTheDocument();
    };

    it('a resignation far from today', async () => {
      serveEmployees();
      server.use(
        http.post('*/api/backend/employees/:id/resignation', () =>
          HttpResponse.json(
            { code: EApiErrorCode.ResignationDateFar, mentions: ['2027-06-20'] },
            { status: 409 },
          ),
        ),
      );
      openPage(EMPLOYEE);
      await press('Ghi nhận nghỉ việc');
      const form = await screen.findByRole('dialog');
      await typeIn('Ngày nghỉ việc', '20/06/2027')(form);
      await press('Lưu', form);
      await within(form).findByRole('button', { name: 'Sửa lại' });

      await expectBackToForm(form);

      expect(within(form).getByLabelText('Ngày nghỉ việc')).toHaveValue('20/06/2027');
    });

    it('an account number another record has', async () => {
      serveDocument();
      holdCheck()(
        HttpResponse.json(
          { code: 'PAYROLL_ACCOUNT_IN_USE', mentions: ['NV012', 'Mindra'] },
          { status: 409 },
        ),
      );
      openPage(PROFILE);
      const form = await fillRequest();
      await press('Gửi đề nghị', form);
      await within(form).findByRole('button', { name: 'Sửa lại' });

      await expectBackToForm(form);

      expect(within(form).getByLabelText('Số tài khoản')).toHaveValue('1903456789012');
    });
  });
});

describe('a department deleted by someone else while it is edited (TC-07 R46)', () => {
  const REMOVED = {
    code: EApiErrorCode.DepartmentRemoved,
    mentions: ['QC', 'Trần Thị Hoa', 'HR', '2027-01-12T03:05:00.000Z'],
  };
  const REMOVED_TEXT =
    'Phòng ban QC đã được Trần Thị Hoa, Nhân sự, xóa lúc 10:05 12/01/2027. Hãy tải lại trang';

  it('keeps the form as typed, and "Lưu" says why nothing is saved', async () => {
    const { queryClient } = openPage('/system/departments?department=d-qc');
    await press('Sửa');
    const form = await findDialog('Sửa phòng ban QC');
    const name = await within(form).findByLabelText('Tên phòng ban');
    await userEvent.type(name, ' mới');

    answerReads({
      '/departments': {
        ...departmentTreeFixture,
        rows: departmentTreeFixture.rows.filter(({ id }) => id !== 'd-qc'),
      },
    });
    const patch = vi.fn<() => void>();
    server.use(
      http.get('*/api/backend/departments/:id/form-options', () =>
        HttpResponse.json(REMOVED, { status: 409 }),
      ),
      http.patch('*/api/backend/departments/:id', () => {
        patch();
        return HttpResponse.json(REMOVED, { status: 409 });
      }),
    );
    await rereadScreen(queryClient);

    expect(form).toBeInTheDocument();
    expect(name).toHaveValue('Bộ phận QC mới');
    // Said in the form, and nowhere else: reading again cannot bring the department back.
    expect(await within(form).findByRole('alert')).toHaveTextContent(REMOVED_TEXT);
    expect(screen.queryByText('Đã có lỗi xảy ra')).not.toBeInTheDocument();
    await press('Lưu', form);
    await waitFor(() => expect(patch).toHaveBeenCalledOnce());
    expect(await within(form).findByRole('alert')).toHaveTextContent(REMOVED_TEXT);
    expect(name).toHaveValue('Bộ phận QC mới');
  });
});

describe('"Sửa" of a department deleted by someone else (TC-07 R46)', () => {
  const open = async (code: EApiErrorCode, mentions: string[] = []): Promise<HTMLElement> => {
    server.use(
      http.get('*/api/backend/departments/:id/form-options', () =>
        HttpResponse.json({ code, mentions }, { status: 409 }),
      ),
    );
    openPage('/system/departments?department=d-qc');
    await press('Sửa');
    const dialog = await findDialog('Sửa phòng ban QC');
    await within(dialog).findByRole('alert');
    return dialog;
  };

  it('says so with a way out only: "Tải lại" could never work', async () => {
    const mentions = ['QC', 'Trần Thị Hoa', 'HR', '2027-01-12T03:05:00.000Z'];
    const dialog = await open(EApiErrorCode.DepartmentRemoved, mentions);

    expect(within(dialog).getByRole('alert')).toHaveTextContent(/^Phòng ban QC đã được/);
    expect(within(dialog).getAllByRole('button')).toEqual([
      within(dialog).getByRole('button', { name: 'Hủy' }),
    ]);
    await userEvent.keyboard('{Escape}');
    await noDialog();
  });

  it('keeps "Tải lại" for any other failure', async () => {
    const dialog = await open(EApiErrorCode.Conflict);

    expect(within(dialog).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });
});

describe('the question before a department is stopped, answered late (TC-07 E83)', () => {
  it('does not open over the form opened since', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    const sent = vi.fn<() => void>();
    server.use(
      http.post('*/api/backend/departments/:id/deactivate/checks', async () => {
        sent();
        await promise;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    openPage('/system/departments?department=d-qc');
    await press('Ngừng dùng');
    await waitFor(() => expect(sent).toHaveBeenCalledOnce());
    await press('Sửa');
    const form = await findDialog('Sửa phòng ban QC');
    const name = await within(form).findByLabelText('Tên phòng ban');
    await userEvent.type(name, ' mới');

    resolve(undefined);
    await settleHistory();

    expect(screen.queryByRole('dialog', { name: /^Ngừng dùng phòng ban/ })).not.toBeInTheDocument();
    expect(name).toHaveValue('Bộ phận QC mới');
  });
});

describe('a list or a question that could not be read', () => {
  it.each([
    [500, 'Đã có lỗi xảy ra. Vui lòng thử lại.'],
    ['offline', CONNECTION_LOST],
  ] as const)(
    'TC-09 R85 the requests of a record (%s) are not said to be none',
    async (status, said) => {
      serveEmployees();
      failReads(['/employees/:id/payroll-requests'], status);
      openPage(EMPLOYEE);

      expect(await screen.findByText(said)).toBeInTheDocument();
      expect(screen.queryByText('Hồ sơ chưa có đề nghị nào')).not.toBeInTheDocument();

      answerReads({ '/employees/:id/payroll-requests': [] });
      await press('Tải lại');
      expect(await screen.findByText('Hồ sơ chưa có đề nghị nào')).toBeInTheDocument();
    },
  );

  /** The browser goes offline as this read is answered: the ones after it are held, not failed. */
  const goOfflineAfter = (path: string, body: object): void =>
    server.use(
      http.get(
        `*/api/backend${path}`,
        () => {
          onlineManager.setOnline(false);
          return HttpResponse.json(body);
        },
        { once: true },
      ),
    );
  const HELD: [string, string, string, object, string, object, string | RegExp][] = [
    [
      'the requests of a record',
      EMPLOYEE,
      '/employees/:id',
      employeeDetailFixture,
      '/employees/:id/payroll-requests',
      [],
      'Hồ sơ chưa có đề nghị nào',
    ],
    [
      'the requests of the profile',
      PROFILE,
      '/me/profile',
      myProfileFixture,
      '/me/payroll-requests',
      [],
      'Hồ sơ chưa có đề nghị nào',
    ],
    [
      'the roles of a user',
      `/system/users/${userDetailFixture.id}`,
      '/users/:id',
      userDetailFixture,
      '/users/:id/company-roles',
      [companyRolesFixture],
      'MDR · Mindra',
    ],
  ];

  it.each(HELD)(
    'TC-09 R85, X8 %s, first read while the browser is offline: said, with "Tải lại"',
    async (_name, route, page, body, path, answer, shows) => {
      serveEmployees();
      answerReads({ [path]: answer });
      goOfflineAfter(page, body);
      openPage(route);
      const main = within(await screen.findByRole('main'));

      expect(await main.findByText(CONNECTION_LOST)).toBeInTheDocument();
      expect(main.queryByText(shows)).not.toBeInTheDocument();

      act(() => onlineManager.setOnline(true));
      expect((await main.findAllByText(shows))[0]).toBeInTheDocument();
      await waitFor(() => expect(main.queryByText(CONNECTION_LOST)).not.toBeInTheDocument());
    },
  );

  it('TC-07 R47 the sessions that a stop of a company ends: said in the dialog, with "Tải lại"', async () => {
    answerReads({
      '/companies/:id': {
        ...companyDetailFixture,
        actions: { ...companyDetailFixture.actions, canDeactivate: true },
      },
    });
    failReads(['/companies/:id/deactivation-preview'], 'offline');
    openPage(`/system/companies/${companyDetailFixture.id}`);
    await press('Ngừng hoạt động');
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(CONNECTION_LOST)).toBeInTheDocument();

    answerReads({ '/companies/:id/deactivation-preview': { openSessionCount: 3 } });
    await press('Tải lại', dialog);

    await waitFor(() =>
      expect(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Ngừng hoạt động' }),
      ).toBeEnabled(),
    );
  });
});

/** The six forms of a company, a department and an employee, filled in up to "Lưu". */
const SIX_FORMS = [
  'Thêm pháp nhân',
  'Sửa pháp nhân',
  'Thêm phòng ban',
  'Sửa phòng ban',
  'Thêm nhân viên',
  'Sửa hồ sơ nhân viên',
];
const LAST_BOX: [RegExp, string][] = [
  [/pháp nhân/, 'Địa chỉ'],
  [/phòng ban/, 'Tên phòng ban'],
  [/nhân viên/, 'Chức danh'],
];
/** What the server answers once one of them is saved. */
const getSaved = (name: string): object => {
  if (name.endsWith('pháp nhân')) return companyDetailFixture;
  return name.endsWith('nhân viên') ? employeeDetailFixture : (departmentTreeFixture.rows[0] ?? {});
};

const fillForm = async (name: string) => {
  const away = FIN01_LEADS_AWAY.find((row) => row.name === name);
  const row = away ?? FIN01_FORMS.find((form) => form.name === name);
  if (!row) throw new Error(`No form ${name}`);
  row.serve?.();
  openPage(row.route);
  if ('fill' in row) await row.fill();
  else {
    await row.open();
    const save = await screen.findByRole('button', { name: 'Lưu' });
    const form = save.closest('dialog');
    if (!form) throw new Error('"Lưu" is in no dialog');
    if (name === 'Thêm phòng ban') await typeIn('Mã phòng ban', 'KT')(form);
    await row.change(form);
  }
  const [, label = ''] = LAST_BOX.find(([about]) => about.test(name)) ?? [];
  const form = screen.getByRole('dialog');
  return { form, box: within(form).getByLabelText<HTMLInputElement>(label) };
};

describe('the forms of a company, a department and an employee being saved', () => {
  it.each(SIX_FORMS)('X2 %s: Enter twice saves once, and the button waits', async (name) => {
    const { form, box } = await fillForm(name);
    const answer = holdWrites();
    await userEvent.type(box, '{Enter}{Enter}');

    await waitFor(() => expect(writes).toHaveLength(1));
    expect(await within(form).findByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    await settleHistory();
    expect(writes).toHaveLength(1);

    answer(getSaved(name));
    await noDialog();
    expect(writes).toHaveLength(1);
  });

  it.each(SIX_FORMS)('X3 %s: a connection lost on "Lưu" keeps what was typed', async (name) => {
    const { form, box } = await fillForm(name);
    const typed = box.value;
    server.use(
      http.all('*/api/backend/*', ({ request }) =>
        request.method === 'GET' ? undefined : HttpResponse.error(),
      ),
    );
    await press('Lưu', form);

    expect(await within(form).findByText(NOT_SAVED)).toBeInTheDocument();
    expect(box).toHaveValue(typed);
    await userEvent.keyboard('{Escape}');
    expect(await findDialog(LEAVE)).toBeInTheDocument();
  });

  const loseWrites = (): void =>
    server.use(
      http.all('*/api/backend/*', ({ request }) =>
        request.method === 'GET' ? undefined : HttpResponse.error(),
      ),
    );

  it('X3 the phone of the profile says so too', async () => {
    openPage(PROFILE);
    const phone = await typePhone();
    loseWrites();
    await press('Lưu');

    expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
    expect(phone).toHaveValue('0987 111 222');
  });

  it('X3 the roles being assigned say so too', async () => {
    openPage(`/system/users/${userDetailFixture.id}`);
    await press('Gán vai trò');
    const form = await screen.findByRole('dialog');
    const role = within(form).getByRole('checkbox', { name: 'Người lập phiếu' });
    await userEvent.click(role);
    loseWrites();
    await press('Lưu', form);

    expect(await within(form).findByText(NOT_SAVED)).toBeInTheDocument();
    expect(role).toBeChecked();
  });

  it('X2 the evidence of a company being uploaded: the button waits', async () => {
    const row = FIN01_FORMS.find(({ name }) => name === 'Tải tệp căn cứ');
    if (!row) throw new Error('No form for the evidence');
    openPage(row.route);
    await row.open();
    const form = await screen.findByRole('dialog');
    await row.change(form);
    const answer = holdWrites();
    await press('Lưu', form);

    expect(await within(form).findByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    answer(null);
  });

  it('X3 the request for a payroll account says so too', async () => {
    server.use(
      http.post('*/api/backend/me/payroll-documents', () =>
        HttpResponse.json(
          { storedFileId: 'file-1', fileName: 'giay-to.pdf', byteSize: 4, duplicateOf: null },
          { status: 201 },
        ),
      ),
      http.post('*/api/backend/me/payroll-requests/checks', () => HttpResponse.error()),
    );
    openPage(PROFILE);
    await press('Đề nghị bỏ');
    const form = await screen.findByRole('dialog');
    await typeIn('Lý do', 'Không dùng nữa')(form);
    await userEvent.upload(
      within(form).getByLabelText('Giấy tờ ngân hàng'),
      new File(['%PDF'], 'giay-to.pdf', { type: 'application/pdf' }),
    );
    await press('Gửi đề nghị', form);

    expect(await within(form).findByText(NOT_SAVED)).toBeInTheDocument();
    expect(within(form).getByLabelText('Lý do')).toHaveValue('Không dùng nữa');
  });
});

describe('the company and the session, with something not saved', () => {
  const atMindra = {
    ...sessionUserFixture,
    permissions: FIN01_CELLS,
    activeCompany: mindraFixture,
  };
  const chooseCompany = async (from: RegExp, to: RegExp): Promise<void> => {
    await userEvent.click(await screen.findByRole('button', { name: from }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: to }));
  };
  const serveCompanies = (): void => {
    serveEditableRoles();
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
    );
  };
  const expectKept = (kept: HTMLElement): void => {
    expect(kept).toBeInTheDocument();
    if (kept.getAttribute('type') === 'checkbox') expect(kept).toBeChecked();
    else expect(kept).toHaveValue('0987 111 222');
  };
  const ROWS: [string, string, () => Promise<HTMLElement>][] = [
    ['the matrix', ROLES, switchCell],
    ['the profile', PROFILE, typePhone],
  ];

  it.each(ROWS)(
    'X4 %s: refused by 3b, kept, and saved once chosen again',
    async (_n, route, change) => {
      serveCompanies();
      openPage(route);
      const kept = await change();
      const refuse = () =>
        HttpResponse.json({ code: EApiErrorCode.WorkingCompanyChanged }, { status: 409 });
      server.use(
        http.post('*/api/backend/roles/:role/matrix/preview', refuse),
        http.patch('*/api/backend/me/profile', refuse),
        http.get('*/api/backend/auth/me', () => HttpResponse.json(atMindra)),
      );
      await press('Lưu');
      expect(
        await screen.findByText(
          'Pháp nhân đang làm việc đã đổi sang Mindra ở tab khác. Hãy chọn lại Hoàn Long trên thanh trên cùng rồi bấm Lưu lại',
        ),
      ).toBeInTheDocument();
      expectKept(kept);

      server.use(
        http.post('*/api/backend/auth/active-company', () =>
          HttpResponse.json({ ...atMindra, activeCompany: hoanLongFixture }),
        ),
      );
      await chooseCompany(/HL · Hoàn Long/, /HL · Hoàn Long/);
      await settleHistory();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expectKept(kept);

      const sent = vi.fn();
      server.use(
        http.post('*/api/backend/roles/:role/matrix/preview', () => {
          sent();
          return HttpResponse.json({
            switchedOn: [],
            switchedOff: [],
            affectedUserCount: 0,
          });
        }),
        http.patch('*/api/backend/me/profile', () => {
          sent();
          return HttpResponse.json({ ...myProfileFixture, phone: '0987 111 222' });
        }),
      );
      await press('Lưu');
      await waitFor(() => expect(sent).toHaveBeenCalledOnce());
    },
  );

  it.each(ROWS)(
    'X5 %s: a logout and a change of company ask in their own words',
    async (_n, route, change) => {
      serveCompanies();
      server.use(http.post('*/api/backend/auth/active-company', () => HttpResponse.json(atMindra)));
      const { path } = openPage(route);
      const kept = await change();

      await userEvent.click(
        screen.getByRole('button', { name: `Tài khoản ${sessionUserFixture.name}` }),
      );
      await userEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
      const logout = await findDialog(LOG_OUT);
      expect(within(logout).getByRole('button', { name: 'Vẫn đăng xuất' })).toBeInTheDocument();
      await press('Ở lại', logout);
      await noDialog();
      expectKept(kept);

      await chooseCompany(/HL · Hoàn Long/, /MDR · Mindra/);
      await press('Ở lại', await findDialog(SWITCH));
      await noDialog();
      expectKept(kept);

      await chooseCompany(/HL · Hoàn Long/, /MDR · Mindra/);
      await press('Vẫn chuyển', await findDialog(SWITCH));
      await waitFor(() => expect(path()).toBe('/'));
      await settleHistory();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );
});

describe('the matrix by the keyboard (X6)', () => {
  it('leads to its title once "Hủy" has dropped the cells, and with them itself', async () => {
    serveEditableRoles();
    openPage(ROLES);
    await switchCell();
    await press('Hủy');
    await answerLeave('Vẫn rời đi');
    await noDialog();

    expect(screen.queryByRole('button', { name: 'Hủy' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Vai trò và quyền' })).toHaveFocus();
  });
});

describe('X7 a partner being added, out of the question of FIN-01', () => {
  const CELLS = fin03Cells(EPermissionAction.Create, EPermissionAction.Update);
  const type = async (label: string, text: string): Promise<void> =>
    userEvent.type(await screen.findByLabelText(label), text);

  it('the menu leaves at once, a logout asks, and a save opens the partner', async () => {
    server.use(
      http.post('*/api/backend/partners/duplicate-suggestions', () => HttpResponse.json([])),
    );
    const { path, go } = openPage('/catalogs/partners/new', CELLS);
    await type('Tên đối tác', 'Minh An');

    await userEvent.click(
      screen.getByRole('button', { name: `Tài khoản ${sessionUserFixture.name}` }),
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    await press('Ở lại', await findDialog(LOG_OUT));
    await noDialog();
    expect(screen.getByLabelText('Tên đối tác')).toHaveValue('Minh An');

    await clickMenu('Tổng quan');
    await waitFor(() => expect(path()).toBe('/'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await go(-1);
    await type('Tên đối tác', 'Minh An');
    await type('Mã số thuế', '0101234567');
    await userEvent.click(screen.getByLabelText('Là nhà cung cấp'));
    await press('Lưu');
    await waitFor(() => expect(path()).toBe(`/catalogs/partners/${partnerFixture.id}`));
  });
});

describe('unsaved input while the page goes on', () => {
  it('TC-05 E19 the profile read again with another company while the menu asks: the phone stays', async () => {
    const [first, second] = [hoanLongFixture, mindraFixture];
    const profile = {
      ...myProfileFixture,
      defaultCompanyId: first.id,
      selectableCompanies: [first, second],
    };
    answerReads({ '/me/profile': profile });
    const { path, queryClient } = openPage(PROFILE);
    const phone = await typePhone();
    await clickMenu('Tổng quan');
    await findDialog(LEAVE);

    answerReads({ '/me/profile': { ...profile, defaultCompanyId: second.id } });
    await rereadScreen(queryClient);
    await settleHistory();

    expect(path()).toBe(PROFILE);
    await answerLeave('Ở lại');
    expect(phone).toBeInTheDocument();
    expect(phone).toHaveValue('0987 111 222');
  });

  it('TC-05 E20 Back to the profile again closes an untouched change of password, whatever the page holds', async () => {
    const app = renderFin02App({
      routes,
      route: PROFILE,
      history: [CATALOGS, PROFILE],
      permissions: FIN01_CELLS,
    });
    const phone = await typePhone();
    await press('Đổi mật khẩu');
    await screen.findByRole('dialog');

    await act(async () => app.router.navigate(-1));

    await noDialog();
    expect(phone).toHaveValue('0987 111 222');
  });

  it.each([
    ['"Hủy"', async () => press('Hủy')],
    [
      'another role',
      async () => {
        const list = screen.getByRole('navigation', { name: 'Vai trò' });
        await userEvent.click(within(list).getByRole('button', { name: 'Quản lý' }));
      },
    ],
  ])('TC-08 E105 the question of %s goes once the cells are saved', async (_how, leave) => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    serveEditableRoles();
    server.use(
      http.post('*/api/backend/roles/:role/matrix/preview', () =>
        HttpResponse.json({
          switchedOn: [{ module: 'FIN-04', action: EPermissionAction.Create, isOn: true }],
          switchedOff: [],
          affectedUserCount: 1,
        }),
      ),
      http.put('*/api/backend/roles/:role/matrix', async () => {
        await promise;
        return HttpResponse.json({ switchedOnCount: 1, switchedOffCount: 0 });
      }),
    );
    openPage(ROLES);
    await switchCell();
    await press('Lưu');
    const password = await screen.findByRole('dialog');
    await typeIn('Mật khẩu hiện tại', 'Passw0rd!')(password);
    await press('Xác nhận', password);
    await waitFor(() => expect(writes).toHaveLength(2));
    await userEvent.keyboard('{Escape}');
    await noDialog();
    await leave();
    await findDialog(LEAVE);

    resolve(undefined);

    expect(await screen.findByText(/^Đã cập nhật quyền/)).toBeInTheDocument();
    await noDialog();
    expect(screen.getByRole('table', { name: 'Kế toán' })).toBeInTheDocument();
  });
});
