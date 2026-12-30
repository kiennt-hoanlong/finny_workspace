import { EApiErrorCode, EEmployeeStatus, EPayrollRequestKind } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  answerReads,
  companyDetailFixture,
  companyRolesFixture,
  composeRoleMatrixFixture,
  employeeDetailFixture,
  FIN01_CELLS,
  hoanLongFixture,
  holdWrites,
  myProfileFixture,
  payrollApprovalFixture,
  pendingApprovalFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  serveEditableRoles,
  serveEmployees,
  server,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
  temporaryPasswordIssueFixture,
  typeIn,
  userDetailFixture,
  userLockResultFixture,
} from '@/test-utils';

import { routes } from './router';

import type { ECompanyRole, IUserActions } from '@finny/shared';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const CATALOGS = '/catalogs';
const PASSWORD = 'Mật khẩu hiện tại';
const PASSWORD_DIALOG = 'Xác nhận bằng mật khẩu';

let writes: string[];
const recordWrite = ({ request }: { request: Request }): void => {
  if (request.method !== 'GET') writes.push(new URL(request.url).pathname);
};

const openPage = (route: string) =>
  renderFin02App({ routes, route, history: [CATALOGS], permissions: FIN01_CELLS });

const findDialog = async (name: string | RegExp): Promise<HTMLElement> =>
  screen.findByRole('dialog', { name });

/** The password typed and sent, with the server slow to answer. */
const confirmSlowly = async (dialog: HTMLElement) => {
  await typeIn(PASSWORD, 'Passw0rd!')(dialog);
  const answer = holdWrites();
  const sent = writes.length;
  const [, confirm] = within(dialog)
    .getAllByRole('button')
    .filter((button) => !button.hasAttribute('aria-pressed') && button.textContent !== '')
    .slice(-2);
  if (!confirm) throw new Error('The dialog has no button that confirms');
  await userEvent.click(confirm);
  await waitFor(() => expect(writes).toHaveLength(sent + 1));
  return answer;
};

const pressEscape = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}');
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
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('a password of the account page confirmed, left, and asked for again (TC-06 E50)', () => {
  const ACTIONS: [string, keyof IUserActions, object, RegExp][] = [
    [
      'Cấp mật khẩu tạm',
      'canReissuePassword',
      temporaryPasswordIssueFixture,
      /^Đã gửi mật khẩu tạm mới/,
    ],
    ['Mở khóa', 'canUnlock', temporaryPasswordIssueFixture, /^Đã mở khóa tài khoản/],
    ['Khóa khẩn', 'canEmergencyLock', userLockResultFixture, /^Đã khóa khẩn tài khoản/],
  ];

  it.each(ACTIONS)(
    '%s: the dialog opened since stays with its password, and the page tells of the first',
    async (action, can, saved, said) => {
      const user = {
        ...userDetailFixture,
        actions: { ...userDetailFixture.actions, canReissuePassword: false, [can]: true },
      };
      answerReads({ '/users/:id': user });
      openPage(`/system/users/${user.id}`);
      await press(action);
      const answer = await confirmSlowly(await screen.findByRole('dialog'));
      await pressEscape();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      await press(action);
      const second = await screen.findByRole('dialog');
      await typeIn(PASSWORD, 'again')(second);

      answer(saved);

      expect(await screen.findByText(said)).toBeInTheDocument();
      expect(second).toBeInTheDocument();
      expect(within(second).getByLabelText(PASSWORD)).toHaveValue('again');
      expect(writes).toHaveLength(1);
    },
  );
});

describe('the matrix of a role saved while the user goes on (TC-08 E100)', () => {
  it('keeps the cell switched since, which the next save sends from the new version', async () => {
    const matrix = { version: 1, isOn: false };
    const sent: { version: number; changes: { action: string }[] }[] = [];
    const first = Promise.withResolvers<undefined>();
    serveEditableRoles();
    server.use(
      http.get<{ role: string }>('*/api/backend/roles/:role/matrix', ({ params }) => {
        const answer = composeRoleMatrixFixture(params.role as ECompanyRole, matrix.version);
        return HttpResponse.json({
          ...answer,
          cells: answer.cells.map((cell) =>
            matrix.isOn && cell.module === 'FIN-04' && ['VIEW', 'CREATE'].includes(cell.action)
              ? { ...cell, isOn: true }
              : cell,
          ),
        });
      }),
      http.put('*/api/backend/roles/:role/matrix', async ({ request }) => {
        const body = (await request.json()) as (typeof sent)[number];
        sent.push(body);
        if (sent.length === 1) await first.promise;
        if (body.version !== matrix.version) {
          return HttpResponse.json({ code: 'RECORD_CHANGED' }, { status: 409 });
        }
        matrix.version += 1;
        matrix.isOn = true;
        return HttpResponse.json({ switchedOnCount: 1, switchedOffCount: 0 });
      }),
    );
    openPage('/system/roles');
    const list = await screen.findByRole('navigation', { name: 'Vai trò' });
    await userEvent.click(await within(list).findByRole('button', { name: 'Kế toán' }));
    const cell = async (action: string): Promise<HTMLElement> =>
      within(await screen.findByRole('table', { name: 'Kế toán' })).getByRole('checkbox', {
        name: `${action}, Kết nối hệ thống`,
      });
    const save = async (): Promise<void> => {
      await press('Lưu');
      const dialog = await screen.findByRole('dialog');
      await typeIn(PASSWORD, 'Passw0rd!')(dialog);
      await press('Xác nhận', dialog);
    };
    await userEvent.click(await cell('Tạo'));
    await save();
    await waitFor(() => expect(sent).toHaveLength(1));
    await pressEscape();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await userEvent.click(await cell('Sửa'));
    act(() => first.resolve(undefined));

    expect(await screen.findByText(/^Đã cập nhật quyền/)).toBeInTheDocument();
    expect(screen.getByText('1 ô chưa lưu')).toBeInTheDocument();
    expect(await cell('Sửa')).toBeChecked();
    await save();
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]).toMatchObject({ version: 2 });
    expect(sent[1]?.changes).toHaveLength(1);
    await waitFor(() => expect(screen.queryByText(/ô chưa lưu/)).not.toBeInTheDocument());
  });
});

describe('the edit of a role saved while its history is open (TC-08 E101)', () => {
  it('leaves the history open', async () => {
    serveEditableRoles();
    openPage('/system/roles');
    await press('Sửa');
    const form = await screen.findByRole('dialog');
    await typeIn('Tên vai trò')(form);
    const answer = holdWrites();
    await press('Lưu', form);
    await waitFor(() => expect(writes).toHaveLength(1));
    await press('Hủy', form);
    await press('Vẫn rời đi', await findDialog(LEAVE));
    await press('Lịch sử thay đổi');
    const history = await findDialog(/^Lịch sử thay đổi/);

    answer(null);

    expect(await screen.findByText(/^Đã lưu vai trò/)).toBeInTheDocument();
    expect(history).toBeInTheDocument();
  });
});

describe('a change of the roles of a user, answered late (TC-08)', () => {
  const roleBox = (form: HTMLElement): HTMLElement =>
    within(form).getByRole('checkbox', { name: 'Xem báo cáo' });
  const openAccount = (): void => {
    const other = {
      ...companyRolesFixture,
      companyId: hoanLongFixture.id,
      companyCode: hoanLongFixture.code,
      companyName: hoanLongFixture.name,
      roles: [],
    };
    answerReads({ '/users/:id/company-roles': [companyRolesFixture, other] });
    openPage(`/system/users/${userDetailFixture.id}`);
  };
  const openAssign = async (code: string, title: RegExp): Promise<HTMLElement> => {
    const card = await screen.findByRole('article', { name: new RegExp(`^${code} ·`) });
    await press('Gán vai trò', card);
    return findDialog(title);
  };

  it('E98 assigned at one company: the dialog of another keeps its choice', async () => {
    openAccount();
    const first = await openAssign(companyRolesFixture.companyCode, /^Gán vai trò tại Mindra$/);
    await userEvent.click(roleBox(first));
    await press('Lưu', first);
    const password = await findDialog('Xác nhận bằng mật khẩu');
    const answer = await confirmSlowly(password);
    await press('Đóng', password);
    await press('Hủy', first);
    await press('Vẫn rời đi', await findDialog(LEAVE));
    const second = await openAssign(
      hoanLongFixture.code,
      new RegExp(`^Gán vai trò tại ${hoanLongFixture.name}$`),
    );
    await userEvent.click(roleBox(second));

    answer(null);

    expect(
      await screen.findByText(/^Đã gán vai trò Xem báo cáo cho .* tại Mindra\. Người này/),
    ).toBeInTheDocument();
    await settleHistory();
    expect(second).toBeInTheDocument();
    expect(roleBox(second)).toBeChecked();
    expect(writes).toHaveLength(1);
  });

  it('E99 removed: the dialog that assigns, opened since, keeps its choice', async () => {
    openAccount();
    await press('Gỡ vai trò Quản lý');
    const question = await findDialog('Gỡ vai trò');
    const answer = holdWrites();
    await press('Gỡ', question);
    await waitFor(() => expect(writes).toHaveLength(1));
    await pressEscape();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const form = await openAssign(companyRolesFixture.companyCode, /^Gán vai trò tại Mindra$/);
    await userEvent.click(roleBox(form));

    answer(null);

    expect(await screen.findByText(/^Đã gỡ vai trò Quản lý/)).toBeInTheDocument();
    await settleHistory();
    expect(form).toBeInTheDocument();
    expect(roleBox(form)).toBeChecked();
  });
});

describe('a session of the profile ended while another is asked about (TC-05 E18)', () => {
  it('leaves the question about the other session open', async () => {
    const [, phone] = myProfileFixture.sessions;
    const sessions = [...myProfileFixture.sessions, { ...phone, id: 's-3', ip: '27.72.55.14' }];
    answerReads({ '/me/profile': { ...myProfileFixture, sessions } });
    openPage('/profile');
    const ask = async (ip: string): Promise<HTMLElement> => {
      const rows = await screen.findAllByRole('row', { name: new RegExp(ip) });
      const button = rows.flatMap((row) => within(row).queryAllByRole('button')).at(0);
      if (button) await userEvent.click(button);
      return screen.findByRole('dialog');
    };
    const first = await ask('113.190.25.14');
    const answer = holdWrites();
    await userEvent.click(within(first).getAllByRole('button').at(-1) as HTMLElement);
    await waitFor(() => expect(writes).toHaveLength(1));
    await pressEscape();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await ask('27.72.55.14');

    answer(null);
    await settleHistory();

    expect(screen.getByRole('dialog')).toHaveTextContent('27.72.55.14');
  });
});

describe('a request for a payroll account (TC-09)', () => {
  const REQUEST = 'Đề nghị đổi tài khoản nhận lương';
  const file = new File(['%PDF'], 'giay-to.pdf', { type: 'application/pdf' });
  const attach = async (form: HTMLElement): Promise<void> =>
    userEvent.upload(within(form).getByLabelText('Giấy tờ ngân hàng'), file);
  const openRequest = async (): Promise<HTMLElement> => {
    await press('Đề nghị đổi');
    return findDialog(REQUEST);
  };

  it('H88 a file alone is input: "Hủy" asks, and "Ở lại" keeps it', async () => {
    openPage('/profile');
    const form = await openRequest();
    await attach(form);

    await press('Hủy', form);
    await press('Ở lại', await findDialog(LEAVE));

    expect(within(form).getByText('giay-to.pdf')).toBeInTheDocument();
    await pressEscape();
    await press('Vẫn rời đi', await findDialog(LEAVE));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(writes).toEqual([]);
  });

  it('H88, E79 sent and left, it is told, and the request opened since stays as typed', async () => {
    server.use(
      http.post('*/api/backend/me/payroll-documents', () =>
        HttpResponse.json(
          { storedFileId: 'file-1', fileName: 'giay-to.pdf', byteSize: 4, duplicateOf: null },
          { status: 201 },
        ),
      ),
      http.post(
        '*/api/backend/me/payroll-requests/checks',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    openPage('/profile');
    const form = await openRequest();
    await userEvent.click(within(form).getByRole('combobox', { name: 'Ngân hàng' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Vietcombank' }));
    await typeIn('Số tài khoản', '1903456789012')(form);
    await typeIn('Tên chủ tài khoản', 'DANG THU TRANG')(form);
    await typeIn('Lý do', 'Đổi ngân hàng')(form);
    await attach(form);
    await press('Gửi đề nghị', form);
    const answer = await confirmSlowly(await findDialog(PASSWORD_DIALOG));
    await pressEscape();
    await press('Hủy', form);
    await press('Vẫn rời đi', await findDialog(LEAVE));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    const second = await openRequest();
    await typeIn('Số tài khoản', '55555')(second);

    answer(
      {
        request: {
          id: 'req-9',
          kind: EPayrollRequestKind.Change,
          submittedAt: '2027-01-02T02:00:00.000Z',
          submittedBy: 'Đặng Thu Trang',
          confirmerRole: 'HR_HEAD',
        },
        confirmer: { role: 'HR_HEAD', companyName: 'Mindra', isOtherCompany: false },
      },
      201,
    );

    expect(await screen.findByText(/^Đã gửi đề nghị đổi tài khoản nhận lương/)).toBeInTheDocument();
    expect(second).toBeInTheDocument();
    expect(within(second).getByLabelText('Số tài khoản')).toHaveValue('55555');
  });
});

describe('the dialog that decides a request for a payroll account (TC-14)', () => {
  const TITLE = 'Xác nhận đề nghị đổi tài khoản nhận lương';
  const openList = () => {
    answerReads({
      '/payroll-requests/pending-for-me': [
        pendingApprovalFixture,
        {
          ...pendingApprovalFixture,
          id: 'req-2',
          employee: { id: 'e-2', code: 'NV013', name: 'Lê Minh Châu' },
        },
      ],
    });
    server.use(
      http.get<{ id: string }>('*/api/backend/payroll-requests/:id', ({ params }) =>
        HttpResponse.json(
          params.id === 'req-2'
            ? {
                ...payrollApprovalFixture,
                id: 'req-2',
                employee: { id: 'e-2', code: 'NV013', name: 'Lê Minh Châu' },
              }
            : payrollApprovalFixture,
        ),
      ),
    );
    // A fixed path goes before the one with a parameter.
    answerReads({
      '/payroll-requests/pending-for-me': [
        pendingApprovalFixture,
        {
          ...pendingApprovalFixture,
          id: 'req-2',
          employee: { id: 'e-2', code: 'NV013', name: 'Lê Minh Châu' },
        },
      ],
    });
    return openPage('/system/payroll-approvals');
  };
  const openRequest = async (name: RegExp): Promise<HTMLElement> => {
    await press(name);
    const dialog = await findDialog(TITLE);
    await within(dialog).findByLabelText('Lý do');
    return dialog;
  };

  it.each(['Không', 'Esc', 'Back'])(
    'E32 a reason typed, then %s: closes or leaves at once, nothing asked',
    async (how) => {
      const { router } = openList();
      const dialog = await openRequest(/^NV012/);
      await typeIn('Lý do', 'Sai tên')(dialog);

      if (how === 'Không') await press('Không', dialog);
      else if (how === 'Esc') await pressEscape();
      else await act(async () => router.navigate(-1));

      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(writes).toEqual([]);
    },
  );

  it('E33 one confirmed and left, it is told, and the next one stays with its reason', async () => {
    openList();
    server.use(
      http.post(
        '*/api/backend/payroll-requests/:id/approve/checks',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const dialog = await openRequest(/^NV012/);
    await press('Xác nhận', dialog);
    const answer = await confirmSlowly(await findDialog(PASSWORD_DIALOG));
    await pressEscape();
    await press('Không', dialog);
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    const next = await openRequest(/^NV013/);
    await typeIn('Lý do', 'Sai tên')(next);

    answer(null);

    expect(await screen.findByText(/^Đã xác nhận đề nghị .* của NV012/)).toBeInTheDocument();
    expect(next).toBeInTheDocument();
    expect(within(next).getByLabelText('Lý do')).toHaveValue('Sai tên');
  });
});

describe('a question of a page answered while a form is open over it', () => {
  /** Another form of the page, with something typed in it. */
  const openForm = async (button: string, label: string): Promise<() => void> => {
    await press(button);
    const form = await screen.findByRole('dialog');
    const field = await within(form).findByLabelText(label);
    await userEvent.type(field, ' mới');
    const typed = (field as HTMLInputElement).value;
    return () => {
      expect(form).toBeInTheDocument();
      expect(field).toHaveValue(typed);
    };
  };
  /** Presses the button that does it, with the server slow to answer, then Esc. */
  const doSlowly = async (name: string) => {
    const question = await screen.findByRole('dialog');
    const answer = holdWrites();
    await press(name, question);
    await waitFor(() => expect(writes).toHaveLength(1));
    await pressEscape();
    await waitFor(() => expect(question).not.toBeInTheDocument());
    return answer;
  };

  it('TC-07 E35 a company in use again leaves the form open', async () => {
    answerReads({
      '/companies/:id': {
        ...companyDetailFixture,
        actions: { ...companyDetailFixture.actions, canReactivate: true },
      },
    });
    openPage(`/system/companies/${companyDetailFixture.id}`);
    await press('Hoạt động lại');
    const answer = await doSlowly('Hoạt động lại');
    const expectAsTyped = await openForm('Sửa', 'Địa chỉ');

    answer(companyDetailFixture);

    expect(await screen.findByText('Pháp nhân MDR đã hoạt động lại')).toBeInTheDocument();
    await settleHistory();
    expectAsTyped();
  });

  it.each([
    ['deleted', null, 204, /^Đã xóa phòng ban/],
    [
      'refused',
      { code: EApiErrorCode.DepartmentInUse, message: 'in use' },
      409,
      /^Phòng ban đã được dùng nên không xóa được/,
    ],
  ])(
    'TC-07 E36 a department %s leaves the form of another row open, and that row selected',
    async (_how, body, status, said) => {
      openPage('/system/departments?department=d-qc');
      await press('Xóa');
      const answer = await doSlowly('Xóa');
      await userEvent.click(await screen.findByRole('row', { name: /Bộ phận Chiến lược/ }));
      const expectAsTyped = await openForm('Sửa', 'Tên phòng ban');

      answer(body, status);

      expect(await screen.findByText(said)).toBeInTheDocument();
      await settleHistory();
      expectAsTyped();
      expect(screen.getByRole('row', { selected: true })).toHaveTextContent('Bộ phận Chiến lược');
    },
  );

  it.each([
    [
      'Hủy nghỉ việc',
      { resignationDate: '2027-01-20', actions: { canChangeResignation: true } },
      /^Đã hủy ngày nghỉ việc/,
    ],
    [
      'Hủy làm việc lại',
      {
        resignationDate: '2027-01-08',
        rehireDate: '2027-01-20',
        status: EEmployeeStatus.Resigned,
        actions: { canChangeRehire: true },
      },
      /^Đã hủy làm việc lại/,
    ],
  ])('TC-09 E80 "%s" leaves the edit open, and is told', async (action, overrides, said) => {
    serveEmployees({
      ...overrides,
      actions: {
        ...employeeDetailFixture.actions,
        canRecordResignation: false,
        ...overrides.actions,
      },
    });
    openPage(`/system/employees/${employeeDetailFixture.id}`);
    await press(action);
    const answer = await doSlowly(action);
    const expectAsTyped = await openForm('Sửa', 'Chức danh');

    answer(employeeDetailFixture);

    expect(await screen.findByText(said)).toBeInTheDocument();
    expectAsTyped();
  });
});
