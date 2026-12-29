import {
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EAssignBlock,
  ECompanyRole,
  ERoleOptionBlock,
} from '@finny/shared';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  companyRolesFixture,
  managerRoleFixture,
  renderWithProviders,
  server,
  userDetailFixture,
} from '@/test-utils';

import { CompanyRolesSection } from './company-roles-section';

import type { IAssignedRole, ICompanyRoles } from '@finny/shared';

const NAME = userDetailFixture.name;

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
  let answer: () => Response = () => new HttpResponse(null, { status: 204 });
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
    answerWith: (next: () => Response) => {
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
        body: { roles: [ECompanyRole.Requester] },
        url: expect.stringContaining('/company-roles/c-2') as string,
      },
    ]);
    expect(onNotice).toHaveBeenCalledWith({
      tone: 'success',
      text: `Đã gán vai trò Người lập phiếu cho ${NAME} tại Mindra`,
      detail: 'Người này đã bị đăng xuất khỏi mọi thiết bị; lần đăng nhập sau dùng vai trò mới.',
    });
  });

  it('asks for the password when a role of the seven is chosen, and saves both at once (H04)', async () => {
    const { requests, onNotice } = renderSection();
    const dialog = await openAssign();
    await userEvent.click(dialog.getByRole('checkbox', { name: /Xem báo cáo/ }));
    await userEvent.click(dialog.getByRole('checkbox', { name: /Nhân sự/ }));

    expect(dialog.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    expect(
      dialog.getByText(
        'Gán vai trò Xem báo cáo, Nhân sự cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
    await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]).toMatchObject({
      password: 'password123',
      body: { roles: [ECompanyRole.ReportViewer, ECompanyRole.Hr] },
    });
    await waitFor(() =>
      expect(onNotice).toHaveBeenCalledWith(
        expect.objectContaining({
          text: `Đã gán vai trò Xem báo cáo, Nhân sự cho ${NAME} tại Mindra`,
        }),
      ),
    );
  });

  it('names only the roles the password is asked for (UC 4.2, 2f)', async () => {
    renderSection();
    const dialog = await openAssign();
    await userEvent.click(dialog.getByRole('checkbox', { name: /Người lập phiếu/ }));
    await userEvent.click(dialog.getByRole('checkbox', { name: /Nhân sự/ }));

    expect(
      dialog.getByText(
        'Gán vai trò Nhân sự cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
      ),
    ).toBeInTheDocument();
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

  it('says nothing of a refusal the design has no sentence for yet (3c)', async () => {
    const { answerWith, requests } = renderSection();
    answerWith(() => refuse(EApiErrorCode.RolePairForbidden, ['Kế toán', 'Thủ quỹ']));
    const dialog = await openAssign();
    await userEvent.click(dialog.getByRole('checkbox', { name: /Thủ quỹ/ }));
    await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
    await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(requests).toHaveLength(1));
    expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks the dual-role question 3d, and sends again only on "Vẫn gán" (E09)', async () => {
    const { answerWith, requests } = renderSection();
    answerWith(() => refuse(EApiErrorCode.DualRoleConfirmationRequired, ['Kế toán trưởng']));
    const dialog = await openAssign();
    await userEvent.click(dialog.getByRole('checkbox', { name: /Thủ quỹ/ }));
    await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), 'password123');
    await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));

    const question = await screen.findByRole('dialog', { name: 'Được kiêm nhiệm' });
    expect(question).toHaveTextContent(
      'Pháp nhân này được phép cho một người giữ cả hai việc Kế toán trưởng và Thủ quỹ, vì công ty nhỏ chưa đủ người. Cặp này sẽ hiện ở màn hình rà soát quyền để theo dõi. Vẫn gán?',
    );
    await userEvent.click(within(question).getByRole('button', { name: 'Không' }));
    expect(requests).toHaveLength(1);

    await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));
    const again = await screen.findByRole('dialog', { name: 'Được kiêm nhiệm' });
    answerWith(() => new HttpResponse(null, { status: 204 }));
    await userEvent.click(within(again).getByRole('button', { name: 'Vẫn gán' }));

    await waitFor(() => expect(requests).toHaveLength(3));
    expect(requests[2]).toMatchObject({
      password: 'password123',
      body: { roles: [ECompanyRole.Cashier], isDualRoleConfirmed: true },
    });
  });

  it('shows the grey 3e sentence in place of the button on the own page (R05)', async () => {
    renderSection([{ ...companyRolesFixture, options: [], assignBlock: EAssignBlock.Self }]);
    expect(
      await screen.findByText(
        'Bạn không tự gán vai trò cho chính mình được. Hãy nhờ quản trị viên khác',
      ),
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
        url: expect.stringMatching(/\/company-roles\/c-2\/MANAGER$/) as string,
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
});
