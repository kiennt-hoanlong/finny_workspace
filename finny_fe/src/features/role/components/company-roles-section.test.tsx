import {
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EAssignBlock,
  ECompanyRole,
  ERoleOptionBlock,
  ROLE_ORIGINAL_NAMES,
} from '@finny/shared';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  companyRolesFixture,
  managerRoleFixture,
  renderWithProviders,
  roleOptionsFixture,
  server,
  userDetailFixture,
} from '@/test-utils';

import { CompanyRolesSection } from './company-roles-section';

import type { IAssignedRole, ICompanyRoles, IRoleConflict } from '@finny/shared';

const NAME = userDetailFixture.name;

const SIGNED_OUT = 'Người này đã bị đăng xuất khỏi mọi thiết bị';
const WILL_SIGN_OUT = 'Người này sẽ bị đăng xuất khỏi mọi thiết bị';
const PASSWORD_DIALOG = 'Xác nhận bằng mật khẩu';

const reportViewer: IAssignedRole = {
  role: ECompanyRole.ReportViewer,
  name: 'Xem báo cáo',
  assignedByName: 'Trần Đức Toàn',
  assignedAt: '2027-01-05T02:00:00.000Z',
  headOfDepartmentNames: [],
  canRemove: true,
};

interface IRequest {
  password: string | null;
  body: unknown;
  url: string;
}

const renderSection = (blocks: ICompanyRoles[] = [companyRolesFixture], route = '/') => {
  const requests: IRequest[] = [];
  let answer: () => Response | Promise<Response> = () => new HttpResponse(null, { status: 204 });
  const record = async (request: Request): Promise<Response> => {
    requests.push({
      password: request.headers.get(CONFIRM_PASSWORD_HEADER),
      body: request.method === 'POST' ? await request.json() : null,
      url: request.url,
    });
    return answer();
  };
  server.use(
    http.get('*/api/backend/users/:id/company-roles', () => HttpResponse.json(blocks)),
    http.post('*/api/backend/users/:id/company-roles/:companyId', ({ request }) => record(request)),
    http.delete('*/api/backend/users/:id/company-roles/:companyId/:role', ({ request }) =>
      record(request),
    ),
  );
  const onNotice = vi.fn();
  renderWithProviders(<CompanyRolesSection onNotice={onNotice} user={userDetailFixture} />, {
    locale: 'vi',
    route,
  });
  return {
    requests,
    onNotice,
    answerWith: (next: () => Response | Promise<Response>) => {
      answer = next;
    },
  };
};

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, mentions }, { status: 409 });

const openAssign = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Gán vai trò' }));
  return within(screen.getByRole('dialog', { name: 'Gán vai trò tại Mindra' }));
};

type TDialogQueries = Awaited<ReturnType<typeof openAssign>>;

const pick = async (dialog: TDialogQueries, name: string) =>
  userEvent.click(dialog.getByRole('checkbox', { name }));

const pickAll = async (dialog: TDialogQueries, names: string[]): Promise<void> =>
  names.reduce(async (before, name) => {
    await before;
    await pick(dialog, name);
  }, Promise.resolve());

const save = async (dialog: TDialogQueries) =>
  userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));

const findPasswordDialog = async () =>
  within(await screen.findByRole('dialog', { name: PASSWORD_DIALOG }));

const confirmPassword = async (password = 'password123') => {
  const dialog = await findPasswordDialog();
  await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), password);
  await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
};

const PAIR_DIALOG = 'Được kiêm nhiệm';
const findPairQuestion = async () => screen.findByRole('dialog', { name: PAIR_DIALOG });

/** A company where the person holds `held`, and none of the nine roles is held or greyed out. */
const composeBlock = (
  held: ECompanyRole[],
  overrides: Partial<ICompanyRoles> = {},
  conflicts: Partial<Record<ECompanyRole, IRoleConflict>> = {},
): ICompanyRoles => ({
  ...companyRolesFixture,
  roles: held.map((role) => ({ ...managerRoleFixture, role, name: ROLE_ORIGINAL_NAMES[role] })),
  options: roleOptionsFixture.map((option) => ({
    ...option,
    block: held.includes(option.role) ? ERoleOptionBlock.Assigned : option.block,
    conflict: conflicts[option.role] ?? null,
  })),
  ...overrides,
});

describe('CompanyRolesSection', () => {
  it('is brought into view by an address that points at it, and only then (H61)', async () => {
    const heading = async () => {
      await screen.findByRole('button', { name: 'Gán vai trò' });
      return screen.getByRole('heading', { name: 'Vai trò theo pháp nhân' });
    };
    const scrolled = vi.fn();
    const { scrollIntoView } = Element.prototype;
    onTestFinished(() => {
      Element.prototype.scrollIntoView = scrollIntoView;
    });
    Element.prototype.scrollIntoView = scrolled;

    renderSection();
    expect(await heading()).not.toHaveFocus();
    expect(scrolled).not.toHaveBeenCalled();
    cleanup();

    renderSection([companyRolesFixture], '/#company-roles');
    expect(await heading()).toHaveFocus();
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it('shows one block per company with role, note, assigner and date (H01, H05)', async () => {
    renderSection([
      {
        ...companyRolesFixture,
        roles: [{ ...managerRoleFixture, headOfDepartmentNames: ['Bộ phận QC'] }, reportViewer],
      },
    ]);
    const block = within(await screen.findByRole('article', { name: 'MDR · Mindra' }));
    expect(block.getByText('Có đánh dấu Được kiêm nhiệm')).toBeInTheDocument();
    const rows = block.getAllByRole('row').map((row) => row.textContent);
    expect(rows).toEqual([
      'Vai tròGhi chúNgười gánNgày gánThao tác',
      'Quản lýTrưởng phòng Bộ phận QCTrần Đức Toàn05/01/2027Gỡ',
      'Xem báo cáoXem báo cáo: toàn bộ pháp nhânTrần Đức Toàn05/01/2027Gỡ',
    ]);
    expect(block.getByRole('status')).toHaveTextContent(
      'Chỉ xem, không sửaChọn phòng ban được xem có ở bản sau.',
    );
  });

  it('offers the nine roles, the greyed ones with why, and the hint (H02, 3a, 3h)', async () => {
    renderSection([
      {
        ...companyRolesFixture,
        options: companyRolesFixture.options.map((option) =>
          option.role === ECompanyRole.CompanyAdmin
            ? { ...option, block: ERoleOptionBlock.ForbiddenPair }
            : option,
        ),
      },
    ]);
    const dialog = await openAssign();

    expect(dialog.getAllByRole('checkbox')).toHaveLength(9);
    expect(dialog.getByRole('checkbox', { name: /Quản lý/ })).toBeDisabled();
    expect(dialog.getByRole('checkbox', { name: /Quản lý/ })).toBeChecked();
    expect(dialog.getByText('Đã gán')).toBeInTheDocument();
    expect(dialog.getByRole('checkbox', { name: /Tổng giám đốc/ })).toBeDisabled();
    expect(dialog.getByText('Không gán trên màn hình')).toBeInTheDocument();
    expect(dialog.getByRole('checkbox', { name: /Quản trị/ })).toBeDisabled();
    expect(dialog.getByText('Cặp vai trò bị cấm')).toBeInTheDocument();
    expect(
      dialog.getByText(
        'Vai trò không tự hết hạn. Người ngoài làm xong việc thì khóa tài khoản ở trang này',
      ),
    ).toBeInTheDocument();
    expect(dialog.getByText(`${NAME} · ${userDetailFixture.email}`)).toBeInTheDocument();
  });

  it('reads the answer of a backend that says no conflicts yet (TASK-1500)', async () => {
    const options = companyRolesFixture.options.map(({ role, name, block }) => ({
      role,
      name,
      block,
    }));
    server.use(
      http.get('*/api/backend/users/:id/company-roles', () =>
        HttpResponse.json([{ ...companyRolesFixture, options }]),
      ),
    );
    renderWithProviders(<CompanyRolesSection onNotice={vi.fn()} user={userDetailFixture} />, {
      locale: 'vi',
    });
    const dialog = await openAssign();

    expect(dialog.getAllByRole('checkbox')).toHaveLength(9);
  });

  it('cannot save without a role (E15)', async () => {
    const { requests } = renderSection();
    const dialog = await openAssign();
    expect(dialog.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    expect(requests).toEqual([]);
  });

  it('assigns a role outside the seven without a password, then says so (H03)', async () => {
    const { requests, onNotice } = renderSection();
    const dialog = await openAssign();
    await userEvent.click(dialog.getByRole('checkbox', { name: /Người lập phiếu/ }));

    expect(dialog.queryByLabelText('Mật khẩu hiện tại')).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests).toEqual([
      {
        password: null,
        body: { roles: [ECompanyRole.Requester], expectedRoles: [ECompanyRole.Manager] },
        url: expect.stringContaining('/company-roles/c-2') as string,
      },
    ]);
    expect(onNotice).toHaveBeenCalledWith({
      tone: 'success',
      text: `Đã gán vai trò Người lập phiếu cho ${NAME} tại Mindra. ${SIGNED_OUT}`,
    });
  });

  it('asks for the password in a dialog of its own after "Lưu", and saves both at once (H04, TASK-1501)', async () => {
    const { requests, onNotice } = renderSection();
    const dialog = await openAssign();
    await pick(dialog, 'Người lập phiếu');
    await pick(dialog, 'Nhân sự');
    await pick(dialog, 'Xem báo cáo');
    expect(screen.queryByLabelText('Mật khẩu hiện tại')).not.toBeInTheDocument();
    await save(dialog);

    // Only the roles the password is asked for (UC 4.2, 2f).
    const asked = await findPasswordDialog();
    expect(
      asked.getByText(
        'Gán vai trò Xem báo cáo, Nhân sự cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
    expect(asked.getByRole('button', { name: 'Xác nhận' })).toBeDisabled();
    expect(requests).toEqual([]);
    await confirmPassword();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      password: 'password123',
      body: { roles: [ECompanyRole.Requester, ECompanyRole.ReportViewer, ECompanyRole.Hr] },
    });
    expect(onNotice).toHaveBeenCalledWith({
      tone: 'success',
      text: `Đã gán vai trò Người lập phiếu, Xem báo cáo, Nhân sự cho ${NAME} tại Mindra. ${SIGNED_OUT}`,
    });
  });

  it('keeps the choice and saves nothing when the password dialog is closed (TASK-1501)', async () => {
    const { requests, answerWith } = renderSection();
    const dialog = await openAssign();
    await pick(dialog, 'Kế toán trưởng');
    await save(dialog);
    const asked = await findPasswordDialog();
    await userEvent.click(asked.getByRole('button', { name: 'Đóng' }));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(dialog.getByRole('checkbox', { name: 'Kế toán trưởng' })).toBeChecked();
    expect(requests).toEqual([]);

    // A wrong password stays in its dialog, and is not said on the form once that is closed.
    answerWith(() =>
      HttpResponse.json({ code: EApiErrorCode.PasswordConfirmationWrong }, { status: 403 }),
    );
    await save(dialog);
    await confirmPassword('wrong');
    const again = await findPasswordDialog();
    expect(
      await again.findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
    ).toBeInTheDocument();
    await userEvent.click(again.getByRole('button', { name: 'Đóng' }));
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
    expect(dialog.getByRole('checkbox', { name: 'Kế toán trưởng' })).toBeChecked();
  });

  it('lists the roles as the spec does, whatever the order they were chosen in (TASK-1499)', async () => {
    const { requests, onNotice } = renderSection([composeBlock([])]);
    const dialog = await openAssign();
    await pick(dialog, 'Người lập phiếu');
    await pick(dialog, 'Quản lý');
    await save(dialog);

    await waitFor(() =>
      expect(onNotice).toHaveBeenCalledWith({
        tone: 'success',
        text: `Đã gán vai trò Quản lý, Người lập phiếu cho ${NAME} tại Mindra. ${SIGNED_OUT}`,
      }),
    );
    expect(requests[0]?.body).toEqual({
      roles: [ECompanyRole.Manager, ECompanyRole.Requester],
      expectedRoles: [],
    });
  });

  it('greys the roles that need an employee record, with why (3j, TASK-1506)', async () => {
    const block = composeBlock([]);
    const needing: ECompanyRole[] = [
      ECompanyRole.Accountant,
      ECompanyRole.ChiefAccountant,
      ECompanyRole.Cashier,
      ECompanyRole.Hr,
    ];
    renderSection([
      {
        ...block,
        options: block.options.map((option) =>
          needing.includes(option.role)
            ? { ...option, block: ERoleOptionBlock.EmployeeNotLinked }
            : option,
        ),
      },
    ]);
    const dialog = await openAssign();

    needing.forEach((role) => {
      expect(
        dialog.getByRole('checkbox', {
          name: `${ROLE_ORIGINAL_NAMES[role]}Chưa nối hồ sơ nhân viên`,
        }),
      ).toBeDisabled();
    });
    expect(dialog.getByRole('checkbox', { name: 'Xem báo cáo' })).toBeEnabled();
  });

  it('shows the 3i frame in the dialog when the record has a resignation date (R07)', async () => {
    const { answerWith } = renderSection();
    answerWith(() => refuse(EApiErrorCode.RoleHolderResigned, ['2027-01-20', 'Mindra']));
    const dialog = await openAssign();
    await userEvent.click(dialog.getByRole('checkbox', { name: /Người lập phiếu/ }));
    await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(
      `${NAME} đã có ngày nghỉ việc 20/01/2027 tại Mindra. Hãy hủy ngày nghỉ việc hoặc chờ người này làm việc lại rồi mới gán vai tròChưa lưu vai trò nào.`,
    );
    expect(screen.getByRole('dialog', { name: 'Gán vai trò tại Mindra' })).toBeInTheDocument();
  });

  it('says at once that cashier cannot go with accountant, and asks for no password (3c, TASK-1500)', async () => {
    const { requests } = renderSection([
      composeBlock([ECompanyRole.Accountant], { isDualRoleAllowed: false }),
    ]);
    const dialog = await openAssign();
    await pick(dialog, 'Quản lý');
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
    await pick(dialog, 'Thủ quỹ');

    expect(dialog.getByRole('alert')).toHaveTextContent(
      'Không gán được vì một người không được vừa là Kế toán vừa là Thủ quỹ (Luật Kế toán). Hãy chọn vai trò khác',
    );
    expect(dialog.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    await pick(dialog, 'Thủ quỹ');
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Lưu' })).toBeEnabled();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(requests).toEqual([]);
  });

  it('asks 3d as soon as cashier is chosen; "Không" leaves it out, "Vẫn gán" only keeps it (E09, TASK-1502)', async () => {
    const { requests } = renderSection([composeBlock([ECompanyRole.ChiefAccountant])]);
    const dialog = await openAssign();
    const cashier = dialog.getByRole('checkbox', { name: 'Thủ quỹ' });
    await userEvent.click(cashier);

    const question = await findPairQuestion();
    expect(
      within(question).getByText(
        `Pháp nhân này được phép cho một người giữ cả hai việc Kế toán trưởng và Thủ quỹ, vì pháp nhân nhỏ chưa đủ người. Cặp này sẽ hiện ở màn hình rà soát quyền để theo dõi. ${WILL_SIGN_OUT}. Vẫn gán?`,
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(question).getByRole('button', { name: 'Không' }));
    expect(cashier).not.toBeChecked();

    await userEvent.click(cashier);
    await userEvent.click(
      within(await findPairQuestion()).getByRole('button', { name: 'Vẫn gán' }),
    );
    expect(cashier).toBeChecked();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(requests).toEqual([]);

    await save(dialog);
    await confirmPassword();
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({
      password: 'password123',
      body: { roles: [ECompanyRole.Cashier], isDualRoleConfirmed: true },
    });
  });

  it.each([ECompanyRole.Manager, ECompanyRole.Requester])(
    'asks 3g as soon as an administrator is given %s (E10, TASK-1504)',
    async (role) => {
      const name = ROLE_ORIGINAL_NAMES[role];
      // Administrator at another company: only the backend knows.
      const { requests } = renderSection([
        composeBlock(
          [],
          {},
          {
            [role]: {
              code: EApiErrorCode.DualRoleConfirmationRequired,
              roles: [ECompanyRole.CompanyAdmin, role],
            },
          },
        ),
      ]);
      const dialog = await openAssign();
      await pick(dialog, name);

      const question = await findPairQuestion();
      expect(
        within(question).getByText(
          `Pháp nhân này được phép cho quản trị viên giữ thêm việc ${name}, vì pháp nhân nhỏ chưa đủ người. Cặp này sẽ hiện ở màn hình rà soát quyền để theo dõi. ${WILL_SIGN_OUT}. Vẫn gán?`,
        ),
      ).toBeInTheDocument();
      await userEvent.click(within(question).getByRole('button', { name: 'Vẫn gán' }));
      expect(requests).toEqual([]);
      await save(dialog);

      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0]).toMatchObject({
        password: null,
        body: { roles: [role], isDualRoleConfirmed: true },
      });
    },
  );

  it('says at once that an administrator gets no extra role without the mark (3g, TASK-1505)', async () => {
    renderSection([composeBlock([ECompanyRole.CompanyAdmin], { isDualRoleAllowed: false })]);
    const dialog = await openAssign();
    await pick(dialog, 'Quản lý');

    expect(dialog.getByRole('alert')).toHaveTextContent(
      'Pháp nhân này chưa đánh dấu Được kiêm nhiệm. Quản trị viên chỉ được giữ thêm vai trò Quản lý và Người lập phiếu khi pháp nhân đã đánh dấu. Hãy chọn vai trò khác',
    );
    expect(dialog.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  });

  it('asks about a pair both of whose roles are chosen, and again after it was undone (3d)', async () => {
    renderSection([composeBlock([])]);
    const dialog = await openAssign();
    await pick(dialog, 'Kế toán');
    await pick(dialog, 'Thủ quỹ');
    await userEvent.click(
      within(await findPairQuestion()).getByRole('button', { name: 'Vẫn gán' }),
    );
    await pick(dialog, 'Kế toán');
    await pick(dialog, 'Kế toán trưởng');

    expect(await findPairQuestion()).toHaveTextContent('Kế toán trưởng và Thủ quỹ');
  });

  it('asks at "Lưu" about a pair left over from a refused choice (3b, 3d)', async () => {
    const { requests } = renderSection([composeBlock([])]);
    const dialog = await openAssign();
    await pick(dialog, 'Quản trị');
    await pick(dialog, 'Kế toán');
    expect(dialog.getByRole('alert')).toHaveTextContent(
      'Không gán được vì quản trị viên chỉ được giữ thêm Quản lý và Người lập phiếu. Hãy chọn vai trò khác',
    );
    await pick(dialog, 'Thủ quỹ');
    await pick(dialog, 'Quản trị');
    await save(dialog);

    expect(await findPairQuestion()).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  const agree = async () =>
    userEvent.click(within(await findPairQuestion()).getByRole('button', { name: 'Vẫn gán' }));

  it.each([
    {
      agreed: ['Quản trị', 'Quản lý'],
      hidden: ['Nhân sự', 'Người lập phiếu', 'Nhân sự'],
      said: 'giữ thêm việc Quản lý, Người lập phiếu,',
    },
    {
      agreed: ['Kế toán', 'Thủ quỹ'],
      hidden: ['Quản trị', 'Kế toán trưởng', 'Quản trị', 'Kế toán'],
      said: 'cả hai việc Kế toán trưởng và Thủ quỹ',
    },
    {
      agreed: ['Kế toán', 'Thủ quỹ'],
      hidden: ['Thủ quỹ', 'Quản trị', 'Thủ quỹ', 'Quản trị'],
      said: 'cả hai việc Kế toán và Thủ quỹ',
    },
  ])(
    'never takes the answer about one pair for another chosen under a refusal ($said)',
    async ({ agreed, hidden, said }) => {
      const { requests } = renderSection([composeBlock([])]);
      const dialog = await openAssign();
      await pickAll(dialog, agreed);
      await agree();
      await pickAll(dialog, hidden);
      await save(dialog);

      expect(await findPairQuestion()).toHaveTextContent(said);
      await agree();
      await save(dialog);
      await confirmPassword();
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0]?.body).toMatchObject({ isDualRoleConfirmed: true });
    },
  );

  it('keeps the answer to the backend for that very choice only (3g)', async () => {
    const { answerWith, requests } = renderSection([composeBlock([])]);
    answerWith(() => refuse(EApiErrorCode.DualRoleConfirmationRequired, ['Quản trị', 'Quản lý']));
    const dialog = await openAssign();
    await pick(dialog, 'Quản lý');
    await save(dialog);
    await agree();
    await pick(dialog, 'Người lập phiếu');
    await save(dialog);

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]?.body).toEqual({
      roles: [ECompanyRole.Manager, ECompanyRole.Requester],
      expectedRoles: [],
    });
  });

  it('holds the choice while its answer is on the way', async () => {
    const { answerWith } = renderSection();
    const { promise, resolve } = Promise.withResolvers<Response>();
    answerWith(() => promise);
    const dialog = await openAssign();
    await pick(dialog, 'Người lập phiếu');
    await save(dialog);

    expect(dialog.getByRole('checkbox', { name: 'Người lập phiếu' })).toBeDisabled();
    expect(dialog.getByRole('checkbox', { name: 'Nhân sự' })).toBeDisabled();
    resolve(refuse(EApiErrorCode.UserLocked));
    expect(await dialog.findByRole('alert')).toBeInTheDocument();
    expect(dialog.getByRole('checkbox', { name: 'Nhân sự' })).toBeEnabled();
  });

  it.each([
    [
      EApiErrorCode.DualRoleConfirmationRequired,
      ['Quản trị hệ thống', 'Quản lý'],
      'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
    ],
    [
      EApiErrorCode.RoleNeedsEmployeeRecord,
      ['Phụ trách nhân sự'],
      'Tài khoản này chưa nối hồ sơ nhân viên nào. Hãy nhờ bộ phận Nhân sự thêm hoặc nối hồ sơ trước khi gán vai trò Phụ trách nhân sự',
    ],
  ])('still has a sentence when a role was renamed meanwhile (%s)', async (code, names, text) => {
    const { answerWith } = renderSection([composeBlock([])]);
    answerWith(() => refuse(code, names));
    const dialog = await openAssign();
    await pick(dialog, 'Quản lý');
    await save(dialog);

    expect(await dialog.findByRole('alert')).toHaveTextContent(text);
  });

  const SAVED_AT = '2026-12-30T10:17:00.000Z';
  const RECORD = ['USER_COMPANY_ROLE', NAME, 'Mindra'];

  it.each([
    [
      'by someone else (MSG-CHUNG-02)',
      EApiErrorCode.RecordChanged,
      [...RECORD, 'Trần Thị B', 'COMPANY_ADMIN', SAVED_AT],
      `Vai trò của ${NAME} tại Mindra đã được Trần Thị B, Quản trị, đổi lúc 17:17 30/12/2026. Hãy tải lại trang để xem bản mới nhất`,
    ],
    [
      'by the caller in another tab (MSG-CHUNG-03)',
      EApiErrorCode.RecordChangedByYou,
      [...RECORD, SAVED_AT],
      `Bạn vừa đổi vai trò của ${NAME} tại Mindra ở thẻ trình duyệt khác lúc 17:17 30/12/2026. Hãy tải lại trang để xem bản mới nhất`,
    ],
  ])(
    'says in the dialog that the roles were changed %s (TASK-1568)',
    async (_by, code, names, text) => {
      const { answerWith, requests, onNotice } = renderSection([
        composeBlock([ECompanyRole.Manager]),
      ]);
      answerWith(() => refuse(code, names));
      const dialog = await openAssign();
      await pick(dialog, 'Người lập phiếu');
      await save(dialog);

      expect(await dialog.findByRole('alert')).toHaveTextContent(text);
      expect(requests[0]?.body).toEqual({
        roles: [ECompanyRole.Requester],
        expectedRoles: [ECompanyRole.Manager],
      });
      expect(onNotice).not.toHaveBeenCalled();
    },
  );

  it('asks the question of the backend when the pair is new to the page, then waits for "Lưu"', async () => {
    const { answerWith, requests } = renderSection([composeBlock([])]);
    answerWith(() => refuse(EApiErrorCode.DualRoleConfirmationRequired, ['Kế toán trưởng']));
    const dialog = await openAssign();
    await pick(dialog, 'Thủ quỹ');
    await save(dialog);
    await confirmPassword();

    const question = await findPairQuestion();
    expect(question).toHaveTextContent('giữ cả hai việc Kế toán trưởng và Thủ quỹ');
    expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
    answerWith(() => new HttpResponse(null, { status: 204 }));
    await userEvent.click(within(question).getByRole('button', { name: 'Vẫn gán' }));
    expect(requests).toHaveLength(1);
    await save(dialog);
    await confirmPassword();

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(requests[1]?.body).toEqual({
      roles: [ECompanyRole.Cashier],
      expectedRoles: [],
      isDualRoleConfirmed: true,
    });
  });

  it.each([
    [
      '3a',
      EApiErrorCode.RoleAlreadyAssigned,
      ['Nhân sự'],
      `Vai trò Nhân sự đã được gán cho ${NAME} tại Mindra. Hãy tải lại trang`,
    ],
    [
      '3a, two saves at once',
      EApiErrorCode.RoleAlreadyAssigned,
      [],
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    ],
    [
      '3b',
      EApiErrorCode.RolePairForbidden,
      ['Kế toán trưởng', 'Tổng giám đốc'],
      'Không gán được vì một người không được vừa là Kế toán trưởng vừa là Tổng giám đốc (kiểm soát nội bộ của Finny). Hãy chọn vai trò khác',
    ],
    [
      '3c',
      EApiErrorCode.RolePairForbidden,
      ['Kế toán', 'Thủ quỹ'],
      'Không gán được vì một người không được vừa là Kế toán vừa là Thủ quỹ (Luật Kế toán). Hãy chọn vai trò khác',
    ],
    [
      '3e',
      EApiErrorCode.RoleSelfAssignment,
      [],
      'Bạn không tự gán vai trò cho chính mình được. Hãy nhờ quản trị viên khác',
    ],
    [
      '3f',
      EApiErrorCode.UserLocked,
      [],
      'Tài khoản này đã bị khóa nên không gán được vai trò. Hãy mở khóa trước',
    ],
    [
      '3h',
      EApiErrorCode.CeoRoleNotAssignable,
      [],
      'Quản trị viên không gán được vai trò Tổng giám đốc. Hãy báo Tổng giám đốc Hoàn Long ký văn bản để đội phát triển gán',
    ],
    [
      '3j',
      EApiErrorCode.RoleNeedsEmployeeRecord,
      ['Nhân sự'],
      'Tài khoản này chưa nối hồ sơ nhân viên nào. Hãy nhờ bộ phận Nhân sự thêm hoặc nối hồ sơ trước khi gán vai trò Nhân sự',
    ],
    [
      'Z1a',
      EApiErrorCode.Internal,
      [],
      'Gán vai trò không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])(
    'says on the form why the backend refused, the choice kept (%s)',
    async (_step, code, mentions, text) => {
      const { answerWith } = renderSection();
      answerWith(() => refuse(code, mentions));
      const dialog = await openAssign();
      await pick(dialog, 'Nhân sự');
      await save(dialog);
      await confirmPassword();

      expect(await dialog.findByRole('alert')).toHaveTextContent(text);
      expect(screen.queryByRole('dialog', { name: PASSWORD_DIALOG })).not.toBeInTheDocument();
      expect(dialog.getByRole('checkbox', { name: 'Nhân sự' })).toBeChecked();
    },
  );

  it('shows the two grey sentences of 3e in place of the button on the own page (R05, TASK-1503)', async () => {
    renderSection([{ ...companyRolesFixture, options: [], assignBlock: EAssignBlock.Self }]);
    expect(
      await screen.findByText(
        'Bạn không tự gán vai trò cho chính mình được. Hãy nhờ quản trị viên khác',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Quản trị viên chỉ được giữ thêm Quản lý và Người lập phiếu'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gán vai trò' })).not.toBeInTheDocument();
  });

  it('has no button to assign for a locked account, and no "Gỡ" where the backend says so (E11, E12)', async () => {
    renderSection([
      {
        ...companyRolesFixture,
        options: [],
        assignBlock: EAssignBlock.CompanyInactive,
        roles: [{ ...managerRoleFixture, canRemove: false }],
      },
    ]);
    await screen.findByRole('article', { name: 'MDR · Mindra' });
    expect(screen.queryByRole('button', { name: 'Gán vai trò' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Gỡ/ })).not.toBeInTheDocument();
  });

  it('removes a role outside the seven after the question, without a password (H07)', async () => {
    const { requests, onNotice } = renderSection();
    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ vai trò Quản lý' }));

    const dialog = within(screen.getByRole('dialog', { name: 'Gỡ vai trò' }));
    expect(
      dialog.getByText(
        `Gỡ vai trò Quản lý của ${NAME} tại Mindra? Người này sẽ bị đăng xuất khỏi mọi thiết bị`,
      ),
    ).toBeInTheDocument();
    expect(dialog.queryByLabelText('Mật khẩu hiện tại')).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Gỡ' }));

    await waitFor(() =>
      expect(onNotice).toHaveBeenCalledWith({
        tone: 'success',
        text: `Đã gỡ vai trò Quản lý của ${NAME} tại Mindra`,
      }),
    );
    expect(requests).toEqual([
      {
        password: null,
        body: null,
        url: expect.stringMatching(
          /\/company-roles\/c-2\/MANAGER\?expectedRoles=MANAGER$/,
        ) as string,
      },
    ]);
  });

  it('asks for the password to remove a role of the seven (H08)', async () => {
    const { requests } = renderSection([{ ...companyRolesFixture, roles: [reportViewer] }]);
    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ vai trò Xem báo cáo' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Gỡ vai trò' }));
    expect(
      dialog.getByText(
        'Gỡ vai trò Xem báo cáo cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Đóng' })).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]?.password).toBe('password123');
  });

  it('keeps the removal dialog open on a wrong password', async () => {
    const { answerWith } = renderSection([{ ...companyRolesFixture, roles: [reportViewer] }]);
    answerWith(() =>
      HttpResponse.json({ code: EApiErrorCode.PasswordConfirmationWrong }, { status: 403 }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ vai trò Xem báo cáo' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Gỡ vai trò' }));
    await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'wrong');
    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));

    expect(
      await dialog.findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
    ).toBeInTheDocument();
  });

  it('asks G1a in the words for oneself, with "Đồng ý" (H09, TASK-1507)', async () => {
    const { requests } = renderSection([
      { ...companyRolesFixture, options: [], assignBlock: EAssignBlock.Self },
    ]);
    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ vai trò Quản lý' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Gỡ vai trò' }));
    expect(
      dialog.getByText(
        `Gỡ vai trò Quản lý của ${NAME} tại Mindra? Bạn sẽ bị đăng xuất khỏi mọi thiết bị. Tiếp tục?`,
      ),
    ).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Đồng ý' }));

    await waitFor(() => expect(requests).toHaveLength(1));
  });

  it.each([
    [
      'G1b, TASK-1508',
      ECompanyRole.CompanyAdmin,
      EApiErrorCode.LastHolder,
      `${NAME} là quản trị viên duy nhất của Mindra. Hãy gán vai trò Quản trị cho người khác trước khi gỡ`,
    ],
    [
      'G2a, TASK-1509',
      ECompanyRole.ChiefAccountant,
      EApiErrorCode.RoleHolderIsChiefAccountant,
      `${NAME} đang là kế toán trưởng của Mindra. Hãy chọn kế toán trưởng khác ở màn hình Khai báo pháp nhân trước khi gỡ vai trò`,
    ],
    [
      'G2c',
      ECompanyRole.Ceo,
      EApiErrorCode.LastHolder,
      'Đây là người giữ vai trò Tổng giám đốc đang hoạt động cuối cùng của pháp nhân. Hãy nhờ đội phát triển gán vai trò Tổng giám đốc cho người khác theo văn bản trước',
    ],
    [
      'removed by someone else',
      ECompanyRole.Hr,
      EApiErrorCode.RoleNotAssigned,
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    ],
    [
      'Z1a',
      ECompanyRole.Hr,
      EApiErrorCode.Internal,
      'Gỡ vai trò không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])('says in the dialog why a role is not removed (%s)', async (_step, role, code, text) => {
    const { answerWith, onNotice } = renderSection([composeBlock([role])]);
    answerWith(() => refuse(code));
    await userEvent.click(
      await screen.findByRole('button', { name: `Gỡ vai trò ${ROLE_ORIGINAL_NAMES[role]}` }),
    );
    const dialog = within(screen.getByRole('dialog', { name: 'Gỡ vai trò' }));
    await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(text);
    expect(dialog.getAllByRole('alert')).toHaveLength(1);
    expect(onNotice).not.toHaveBeenCalled();
  });

  const headQuestion = (departments: string): string =>
    `${NAME} đang là trưởng phòng của ${departments}. Sau khi gỡ, phiếu mới của các phòng ban này do Tổng giám đốc duyệt; phiếu đang chờ người này duyệt cần Tổng giám đốc chuyển người duyệt. ${WILL_SIGN_OUT}. Vẫn gỡ?`;

  it('asks only G2d to remove Manager from the head of a department (E14, TASK-1510)', async () => {
    const { requests, onNotice } = renderSection([
      {
        ...companyRolesFixture,
        roles: [{ ...managerRoleFixture, headOfDepartmentNames: ['Bộ phận QC', 'Kho'] }],
      },
    ]);
    const remove = await screen.findByRole('button', { name: 'Gỡ vai trò Quản lý' });
    await userEvent.click(remove);
    expect(screen.getByText(headQuestion('Bộ phận QC, Kho'))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Không' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests).toEqual([]);

    await userEvent.click(remove);
    await userEvent.click(screen.getByRole('button', { name: 'Vẫn gỡ' }));
    await waitFor(() => expect(onNotice).toHaveBeenCalledTimes(1));
    expect(requests.map(({ url }) => new URL(url).search)).toEqual([
      '?expectedRoles=MANAGER&isDepartmentHeadConfirmed=true',
    ]);
  });

  it('turns to G2d when the manager was made a head since the page was read (E14)', async () => {
    const { requests, answerWith } = renderSection();
    answerWith(() => refuse(EApiErrorCode.DepartmentHeadConfirmationRequired, ['Bộ phận QC']));
    await userEvent.click(await screen.findByRole('button', { name: 'Gỡ vai trò Quản lý' }));
    await userEvent.click(screen.getByRole('button', { name: 'Gỡ' }));

    expect(await screen.findByText(headQuestion('Bộ phận QC'))).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    answerWith(() => new HttpResponse(null, { status: 204 }));
    await userEvent.click(screen.getByRole('button', { name: 'Vẫn gỡ' }));
    await waitFor(() => expect(requests).toHaveLength(2));
    expect(new URL(requests[1]?.url ?? '').search).toBe(
      '?expectedRoles=MANAGER&isDepartmentHeadConfirmed=true',
    );
  });
});
