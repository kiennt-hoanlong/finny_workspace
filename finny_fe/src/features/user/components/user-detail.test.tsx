import { readFileSync } from 'node:fs';
import path from 'node:path';

import {
  composePermissionCode,
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EAuditModule,
  ELastHolderKind,
  EPermissionAction,
  ERecordHistoryChange,
  EUserAccountStatus,
  EUserStandingKind,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { formatVnDateTime } from '@/lib';
import {
  composeHistoryEntry,
  composeHistoryPage,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  temporaryPasswordIssueFixture,
  userDetailFixture,
  userLockResultFixture,
} from '@/test-utils';

import { formatValidUntil } from '../format';
import { useUserQuery } from '../hooks';
import { UserDetail } from './user-detail';
import styles from './user.module.css';

import type { IUserActions, IUserDetail, IUserLockResult, IUserStanding } from '@finny/shared';

const NAME = userDetailFixture.name;
const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const NO_ACTIONS: IUserActions = {
  canEdit: false,
  canChangeEmail: false,
  canReissuePassword: false,
  canLock: false,
  canUnlock: false,
  isUnlockByDocumentOnly: false,
  canRemoveTempLock: false,
  canEmergencyLock: false,
  canEndSessions: false,
};
const LAST_ADMIN = `${NAME} là quản trị viên duy nhất của Mindra. Hãy gán vai trò Quản trị cho người khác trước khi khóa`;
const LAST_CEO = `${NAME} là người giữ vai trò Tổng giám đốc duy nhất của Hoàn Long, Mindra. Hãy nhờ đội phát triển gán vai trò Tổng giám đốc cho người khác theo văn bản trước khi khóa`;

/** The account page as the route shows it: the account is read, then read again after an action. */
const AccountPage = () => {
  const { data: user } = useUserQuery(userDetailFixture.id);
  return user ? <UserDetail user={user} /> : <p>loading account</p>;
};

/** Shows the page of `user`; a later call of the returned function changes what the API answers. */
const renderAccount = async (
  user: IUserDetail = userDetailFixture,
  state?: unknown,
  permissions: string[] = [],
) => {
  let current = user;
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: mindraFixture, permissions }),
    ),
    http.get('*/api/backend/users/:id', () => HttpResponse.json(current)),
  );
  const view = renderWithProviders(<AccountPage />, { locale: 'vi' });
  if (state !== undefined) await view.router.navigate('/', { state });
  await screen.findByRole('heading', { level: 1, name: user.name });
  return {
    ...view,
    setAccount: (next: IUserDetail) => {
      current = next;
    },
  };
};

const withActions = (actions: Partial<IUserActions>, fields: Partial<IUserDetail> = {}) => ({
  ...userDetailFixture,
  ...fields,
  actions: { ...NO_ACTIONS, ...actions },
});

/** Answers a `POST /users/:id/<action>` and keeps the confirmation password of every call. */
const answerAction = (action: string, respond: () => Response): (string | null)[] => {
  const passwords: (string | null)[] = [];
  server.use(
    http.post(`*/api/backend/users/:id/${action}`, ({ request }) => {
      passwords.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
      return respond();
    }),
  );
  return passwords;
};

const refuse = (code: EApiErrorCode, status = 409) => HttpResponse.json({ code }, { status });

const press = async (name: string): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

/** Types the caller's own password in the open dialog and confirms the action. */
const confirmWith = async (password: string): Promise<void> => {
  const dialog = within(screen.getByRole('dialog'));
  await userEvent.type(dialog.getByLabelText('Mật khẩu hiện tại'), password);
  await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
};

const actionNames = (): (string | null)[] => {
  const group = screen.getByRole('group', { name: 'Thao tác trên tài khoản' });
  return [...group.querySelectorAll('a, button')].map((control) => control.textContent);
};

const REPORT_VIEWER_REMINDER =
  'Tài khoản này còn vai trò Xem báo cáo. Hãy gỡ ở màn hình Gán vai trò nếu người này đã xong việc';

describe('UserDetail', () => {
  it('shows the account as the design does, and the line that stands for delete (1b)', async () => {
    await renderAccount(userDetailFixture, undefined, [VIEW_USERS]);

    expect(
      await screen.findByText('qc@mindra.vn · Trưởng bộ phận QC · Bộ phận QC · Mindra'),
    ).toBeInTheDocument();
    const info = screen.getByRole('region', { name: 'Thông tin' });
    expect([...info.querySelectorAll('dt, dd')].map((cell) => cell.textContent)).toEqual([
      'Số điện thoại',
      '0912 345 678',
      'Pháp nhân mặc định',
      'Mindra',
      'Phòng ban tại Mindra',
      'Bộ phận QC',
      'Lần đăng nhập gần nhất',
      formatVnDateTime(new Date('2027-01-12T01:02:00.000Z')),
    ]);
    expect(
      within(info).getByText('Tài khoản không xóa được. Hãy khóa tài khoản nếu không dùng nữa'),
    ).toBeInTheDocument();
    const roles = within(screen.getByRole('region', { name: 'Vai trò theo pháp nhân' }));
    expect(await roles.findByText('Quản lý')).toBeInTheDocument();
    expect(screen.getAllByRole('region')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /xóa/i })).not.toBeInTheDocument();
  });

  it('does not read the roles for a director without View on FIN-01 (QT-10a, TASK-1383)', async () => {
    let reads = 0;
    server.use(
      http.get('*/api/backend/users/:id/company-roles', () => {
        reads += 1;
        return refuse(EApiErrorCode.PermissionDenied, 403);
      }),
    );
    const { queryClient } = await renderAccount(withActions({ canEmergencyLock: true }));
    expect(await screen.findByText(/Mindra/, { selector: 'p' })).toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(actionNames()).toEqual(['Khóa khẩn']);
    expect(screen.queryByText('Vai trò theo pháp nhân')).not.toBeInTheDocument();
    expect(reads).toBe(0);
  });

  it('keeps the roles of a locked account on the page (H13)', async () => {
    await renderAccount(
      withActions({ canEdit: true, canUnlock: true }, { status: EUserAccountStatus.Locked }),
      undefined,
      [VIEW_USERS],
    );
    expect(actionNames()).toEqual(['Sửa', 'Mở khóa']);
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Vai trò theo pháp nhân' })).toHaveTextContent(
        'Quản lý',
      ),
    );
  });

  it('shows only the email under the name of someone without a record at the working company', async () => {
    await renderAccount({ ...userDetailFixture, jobTitle: null, departmentName: null });
    expect(await screen.findByText('qc@mindra.vn')).toBeInTheDocument();
  });

  it('says so for an account without a role, a default company or the other details', async () => {
    server.use(http.get('*/api/backend/users/:id/company-roles', () => HttpResponse.json([])));
    await renderAccount(
      {
        ...userDetailFixture,
        roles: [],
        selectableCompanies: [],
        defaultCompanyId: null,
        departmentName: null,
        phone: null,
        lastLoginAt: null,
      },
      undefined,
      [VIEW_USERS],
    );
    expect(await screen.findByText('Chưa có vai trò ở pháp nhân nào')).toBeInTheDocument();
    expect(screen.getByText('Tự điền ở lần gán vai trò đầu tiên')).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  it('says it in Vietnam time, wherever the computer is set (E94, TASK-1573)', async () => {
    vi.stubEnv('TZ', 'America/New_York');
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    await renderAccount({
      ...userDetailFixture,
      status: EUserAccountStatus.TempLocked,
      temporaryLocks: [
        {
          ip: '171.244.8.30',
          lockedAt: '2027-01-12T11:15:00.000Z',
          lockedUntil: '2027-01-12T11:30:00.000Z',
          failedAttempts: 5,
        },
      ],
    });
    expect(screen.getByRole('status')).toHaveTextContent(/^Tạm khóa đến 18:30 .* lúc 18:15\./);
  });

  it('says until when, for which address and after how many wrong passwords each temporary lock holds (Figma 736:330071, E09)', async () => {
    await renderAccount({
      ...userDetailFixture,
      status: EUserAccountStatus.TempLocked,
      temporaryLocks: [
        {
          ip: '171.244.8.30',
          lockedAt: '2027-01-12T02:05:00.000Z',
          lockedUntil: '2027-01-12T02:20:00.000Z',
          failedAttempts: 3,
        },
        {
          ip: '10.0.0.7',
          lockedAt: '2027-01-12T02:10:00.000Z',
          lockedUntil: '2027-01-12T02:25:00.000Z',
          failedAttempts: 3,
        },
      ],
    });
    const notes = screen.getAllByRole('status');
    expect(notes).toHaveLength(2);
    expect(notes[0]).toHaveTextContent(
      /^Tạm khóa đến 09:20 với địa chỉ IP 171\.244\.8\.30Nhập sai mật khẩu 3 lần liên tiếp lúc 09:05\. Phiên đang mở giữ nguyên: 2 phiên\.$/,
    );
    expect(notes[1]).toHaveTextContent('10.0.0.7');
  });

  it('folds the actions into "…" for narrower screens: all of them, and all but the last two', async () => {
    await renderAccount(withActions({ ...userDetailFixture.actions, canRemoveTempLock: true }));
    const [phone, tablet] = screen.getAllByRole('button', { name: 'Thao tác khác' });

    await userEvent.click(phone as HTMLElement);
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Sửa',
      'Cấp mật khẩu tạm',
      'Gỡ khóa tạm',
      'Khóa tài khoản',
    ]);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(tablet as HTMLElement);
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Sửa',
      'Cấp mật khẩu tạm',
    ]);
  });

  it('needs no "…" beside two actions on a tablet', async () => {
    await renderAccount(withActions({ canEdit: true, canUnlock: true }));
    expect(screen.getAllByRole('button', { name: 'Thao tác khác' })).toHaveLength(1);
  });

  it('runs an action chosen from "…"', async () => {
    await renderAccount();
    await userEvent.click(
      screen.getAllByRole('button', { name: 'Thao tác khác' })[0] as HTMLElement,
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Khóa tài khoản' }));
    expect(screen.getByRole('dialog', { name: 'Khóa tài khoản' })).toBeInTheDocument();
  });

  it.each<[string, Partial<IUserActions>, string[]]>([
    [
      'an administrator on an active account',
      userDetailFixture.actions,
      ['Sửa', 'Cấp mật khẩu tạm', 'Khóa tài khoản'],
    ],
    [
      'an administrator on a temporarily locked account',
      { ...userDetailFixture.actions, canRemoveTempLock: true },
      ['Sửa', 'Cấp mật khẩu tạm', 'Gỡ khóa tạm', 'Khóa tài khoản'],
    ],
    ['an administrator on their own account (1a, C1c)', { canEdit: true }, ['Sửa']],
    ['a CEO on an administrator (H19)', { canEmergencyLock: true }, ['Khóa khẩn']],
    ['someone with View only (R14)', {}, []],
  ])('offers to %s exactly the buttons the backend allows', async (_who, actions, expected) => {
    await renderAccount(withActions(actions));
    expect(actionNames()).toEqual(expected);
  });

  it('says the company is inactive when the backend refuses an action for it', async () => {
    server.use(
      http.delete('*/api/backend/users/:id/temporary-lock', () =>
        HttpResponse.json({ code: EApiErrorCode.CompanyInactive }, { status: 403 }),
      ),
    );
    await renderAccount(withActions({ canRemoveTempLock: true }));
    await press('Gỡ khóa tạm');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    );
  });

  it('edits in a dialog over the page, then shows the saved sentence and the new values (H06)', async () => {
    const { router, setAccount } = await renderAccount();
    server.use(
      http.patch('*/api/backend/users/:id', async ({ request }) => {
        const saved = { ...userDetailFixture, ...((await request.json()) as object) };
        setAccount(saved);
        return HttpResponse.json(saved);
      }),
    );
    await press('Sửa');

    expect(screen.getByRole('dialog', { name: 'Sửa người dùng' })).toBeInTheDocument();
    const name = screen.getByLabelText('Họ và tên');
    await userEvent.clear(name);
    await userEvent.type(name, 'Phạm Thị Lan');
    await press('Lưu');

    expect(await screen.findByText('Đã lưu thông tin của Phạm Thị Lan')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Phạm Thị Lan' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('shows the sentence a create or an edit sent along', async () => {
    await renderAccount(userDetailFixture, {
      userNotices: [{ tone: 'success', text: 'Đã lưu thông tin của Trưởng bộ phận QC' }],
    });
    expect(screen.getByRole('status')).toHaveTextContent('Đã lưu thông tin của Trưởng bộ phận QC');
  });

  describe('issue a temporary password again', () => {
    it('asks for the password, then says where the new one went and until when (H10)', async () => {
      const passwords = answerAction('temporary-password', () =>
        HttpResponse.json(temporaryPasswordIssueFixture),
      );
      await renderAccount();
      await press('Cấp mật khẩu tạm');

      // The question of v2.39 (H22).
      expect(screen.getByRole('dialog', { name: 'Cấp mật khẩu tạm' })).toHaveTextContent(
        `Cấp mật khẩu tạm mới cho ${NAME}? Mật khẩu tạm gửi tới qc@mindra.vn và mọi phiên của người này kết thúc`,
      );
      expect(
        screen.getByText(
          'Cấp mật khẩu tạm cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
        ),
      ).toBeInTheDocument();
      await confirmWith('password123');

      const validUntil = formatValidUntil(temporaryPasswordIssueFixture.validUntil);
      expect(
        await screen.findByText(
          `Đã gửi mật khẩu tạm mới tới qc@mindra.vn, hạn dùng đến ${validUntil}`,
        ),
      ).toBeInTheDocument();
      expect(passwords).toEqual(['password123']);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('says the email could not be sent and to issue again, when the send failed (E07)', async () => {
      answerAction('temporary-password', () =>
        HttpResponse.json({ ...temporaryPasswordIssueFixture, isMailed: false }),
      );
      await renderAccount();
      await press('Cấp mật khẩu tạm');
      await confirmWith('password123');

      expect(
        await screen.findByText(
          'Chưa gửi được mật khẩu tạm mới tới qc@mindra.vn. Hãy bấm Cấp mật khẩu tạm lần nữa',
        ),
      ).toBeInTheDocument();
    });

    it('keeps the dialog open on a wrong password (R05)', async () => {
      answerAction('temporary-password', () =>
        refuse(EApiErrorCode.PasswordConfirmationWrong, 403),
      );
      await renderAccount();
      await press('Cấp mật khẩu tạm');
      await confirmWith('wrong-password');

      expect(
        await screen.findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
      ).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it.each([
      [
        'names the wrong passwords on the one that starts the lock',
        { code: EApiErrorCode.LoginLockStarted, retryAfterSeconds: 600, failedAttempts: 5 },
        /^Bạn đã nhập sai 5 lần\. Tài khoản bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
      ],
      [
        'only says until when on a try made during the lock',
        { code: EApiErrorCode.LoginLocked, retryAfterSeconds: 600 },
        /^Tài khoản đang bị khóa tạm đến \d{2}:\d{2}\. Hãy thử lại sau$/,
      ],
    ])('%s (R05)', async (_case, body, text) => {
      answerAction('temporary-password', () => HttpResponse.json(body, { status: 429 }));
      await renderAccount();
      await press('Cấp mật khẩu tạm');
      await confirmWith('password123');

      expect(await screen.findByText(text)).toBeInTheDocument();
    });

    it('reads the account again when it was locked meanwhile (C1a)', async () => {
      answerAction('temporary-password', () => refuse(EApiErrorCode.UserLocked));
      const { setAccount } = await renderAccount();
      setAccount(withActions({ canUnlock: true }, { status: EUserAccountStatus.Locked }));
      await press('Cấp mật khẩu tạm');
      await confirmWith('password123');

      expect(
        await screen.findByText(
          'Tài khoản đã thay đổi nên không làm được việc này. Thông tin trên trang đã được tải lại',
        ),
      ).toBeInTheDocument();
      await waitFor(() => expect(actionNames()).toEqual(['Mở khóa']));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('end all sessions (FIN-01 UC 4.12, K1d)', () => {
    const ADMIN = [EPermissionAction.View, EPermissionAction.Update].map((action) =>
      composePermissionCode(EAuditModule.Fin01, action),
    );

    it('asks with the number of open sessions, then says how many ended (H29)', async () => {
      const passwords = answerAction('sessions/end', () => HttpResponse.json({ endedCount: 2 }));
      await renderAccount(
        { ...userDetailFixture, actions: { ...userDetailFixture.actions, canEndSessions: true } },
        undefined,
        ADMIN,
      );
      await userEvent.click(await screen.findByRole('button', { name: 'Kết thúc tất cả phiên' }));

      const dialog = screen.getByRole('dialog', { name: 'Kết thúc tất cả phiên' });
      expect(dialog).toHaveTextContent(`Kết thúc 2 phiên đang mở của ${NAME}?`);
      await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc tất cả phiên' }));

      expect(await screen.findByText('Đã kết thúc 2 phiên đăng nhập')).toBeInTheDocument();
      expect(passwords).toEqual([null]);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('is not offered on an account outside the working company, even with the Update cell (H24)', async () => {
      await renderAccount(withActions({ canEdit: true }), undefined, ADMIN);
      // The session's cells are in once the edit the server allows shows.
      await waitFor(() => expect(actionNames()).toContain('Sửa'));
      expect(actionNames()).not.toContain('Kết thúc tất cả phiên');
    });

    it('is not offered without the Update cell, on the own page or without a session (K1b)', async () => {
      await renderAccount();
      expect(actionNames()).not.toContain('Kết thúc tất cả phiên');
    });

    it('is not offered on the own page, which has no design yet (K1c)', async () => {
      await renderAccount({ ...userDetailFixture, isSelf: true }, undefined, ADMIN);
      expect(actionNames()).not.toContain('Kết thúc tất cả phiên');
    });
  });

  describe('lock', () => {
    it('says how many sessions will end, then how many ended (H12)', async () => {
      const passwords = answerAction('lock', () => HttpResponse.json(userLockResultFixture));
      const { setAccount } = await renderAccount();
      await press('Khóa tài khoản');

      const dialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' });
      expect(dialog).toHaveTextContent(
        `Khóa tài khoản ${NAME}? 2 phiên đang mở sẽ bị kết thúc và khóa tạm được gỡ. Chủ tài khoản sẽ nhận email báo việc khóa.`,
      );
      expect(passwords).toEqual([]);
      setAccount(withActions({ canUnlock: true }, { status: EUserAccountStatus.Locked }));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Khóa' }));

      expect(await screen.findByRole('status')).toHaveTextContent(
        `Đã khóa tài khoảnĐã khóa tài khoản ${NAME}, kết thúc 2 phiên đăng nhập`,
      );
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      // No password for a manual lock.
      expect(passwords).toEqual([null]);
      await waitFor(() => expect(actionNames()).toEqual(['Mở khóa']));
    });

    it('says the account was just locked by someone else, and locks nothing (TASK-1557)', async () => {
      answerAction('lock', () => refuse(EApiErrorCode.UserLocked));
      await renderAccount();
      await press('Khóa tài khoản');
      const dialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Khóa' }));

      expect(
        await screen.findByText('Việc này vừa được người khác làm. Hãy tải lại trang'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('reminds to remove the report viewer role of someone without an employee record (H59)', async () => {
      await renderAccount({ ...userDetailFixture, isReportViewerWithoutEmployee: true });
      await press('Khóa tài khoản');

      const dialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' });
      expect(within(dialog).getByText(REPORT_VIEWER_REMINDER)).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Khóa' })).toBeEnabled();
    });

    it('shows no reminder when the answer carries no mark, as from the backend before (H60)', async () => {
      const { isReportViewerWithoutEmployee: _mark, ...unmarked } = userDetailFixture;
      await renderAccount(unmarked as IUserDetail);
      await press('Khóa tài khoản');

      const dialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' });
      expect(within(dialog).queryByText(REPORT_VIEWER_REMINDER)).not.toBeInTheDocument();
    });

    it('does nothing when the question is cancelled', async () => {
      const passwords = answerAction('lock', () => HttpResponse.json(userLockResultFixture));
      await renderAccount();
      await press('Khóa tài khoản');
      await press('Không');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(passwords).toEqual([]);
    });

    it('adds a line for each kind of record that still names the user (5a, H14, H15)', async () => {
      const result: IUserLockResult = {
        endedSessionCount: 0,
        standings: [
          {
            kind: EUserStandingKind.ChiefAccountant,
            companyId: 'c-1',
            companyName: 'Hoàn Long',
            departmentId: null,
            departmentName: null,
            cashSourceId: null,
            cashSourceLabel: null,
          },
          {
            kind: EUserStandingKind.DepartmentHead,
            companyId: 'c-1',
            companyName: 'Hoàn Long',
            departmentId: 'd-1',
            departmentName: 'Bộ phận Kinh doanh',
            cashSourceId: null,
            cashSourceLabel: null,
          },
          {
            kind: EUserStandingKind.ChiefAccountant,
            companyId: 'c-2',
            companyName: 'Mindra',
            departmentId: null,
            departmentName: null,
            cashSourceId: null,
            cashSourceLabel: null,
          },
          {
            kind: EUserStandingKind.LegalRepresentative,
            companyId: 'c-2',
            companyName: 'Mindra',
            departmentId: null,
            departmentName: null,
            cashSourceId: null,
            cashSourceLabel: null,
          },
        ],
      };
      answerAction('lock', () => HttpResponse.json(result));
      await renderAccount();
      await press('Khóa tài khoản');
      await press('Khóa');

      expect(
        await screen.findByText(`Đã khóa tài khoản ${NAME}, kết thúc 0 phiên đăng nhập`),
      ).toBeInTheDocument();
      const titles = screen
        .getAllByRole('status')
        .map((notice) => notice.querySelector('p')?.textContent);
      expect(titles.slice(1)).toEqual([
        'Người này đang là kế toán trưởng của Hoàn Long, kế toán trưởng của Mindra. Hãy chọn người khác thay',
        'Người này đang là trưởng phòng Bộ phận Kinh doanh của Hoàn Long. Đã báo bộ phận Nhân sự',
        'Người này đang là người đại diện theo pháp luật của Mindra. Hãy chọn người khác thay',
      ]);
      expect(
        screen.getByText('Hãy nhờ bộ phận Nhân sự chọn trưởng phòng khác.'),
      ).toBeInTheDocument();
    });

    it('links each company to its page and each department to its row on the tree (H32)', async () => {
      const result: IUserLockResult = {
        endedSessionCount: 0,
        standings: [
          {
            kind: EUserStandingKind.ChiefAccountant,
            companyId: 'c-2',
            companyName: 'Mindra',
            departmentId: null,
            departmentName: null,
            cashSourceId: null,
            cashSourceLabel: null,
          },
          {
            kind: EUserStandingKind.DepartmentHead,
            companyId: 'c-2',
            companyName: 'Mindra',
            departmentId: 'd-qc',
            departmentName: 'Bộ phận QC',
            cashSourceId: null,
            cashSourceLabel: null,
          },
        ],
      };
      answerAction('lock', () => HttpResponse.json(result));
      await renderAccount();
      await press('Khóa tài khoản');
      await press('Khóa');

      await screen.findByRole('link', { name: 'Bộ phận QC' });
      expect(
        screen.getAllByRole('link', { name: 'Mindra' }).map((link) => link.getAttribute('href')),
      ).toEqual(['/system/companies/c-2', '/system/companies/c-2']);
      expect(screen.getByRole('link', { name: 'Bộ phận QC' })).toHaveAttribute(
        'href',
        '/system/departments?department=d-qc',
      );
    });

    it('leaves a department of another company than the working one as plain text (H32)', async () => {
      const result: IUserLockResult = {
        endedSessionCount: 0,
        standings: [
          {
            kind: EUserStandingKind.DepartmentHead,
            companyId: 'c-1',
            companyName: 'Hoàn Long',
            departmentId: 'd-hl',
            departmentName: 'Phòng Kế toán',
            cashSourceId: null,
            cashSourceLabel: null,
          },
        ],
      };
      answerAction('lock', () => HttpResponse.json(result));
      await renderAccount();
      await press('Khóa tài khoản');
      await press('Khóa');

      await screen.findByRole('link', { name: 'Hoàn Long' });
      expect(screen.getByText('Phòng Kế toán', { exact: false })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Phòng Kế toán' })).not.toBeInTheDocument();
    });

    it('names the cash sources the user keeps after "của:" (FIN-02 H91, E92)', async () => {
      const custodian = (id: string, label: string): IUserStanding => ({
        kind: EUserStandingKind.Custodian,
        companyId: 'c-1',
        companyName: 'Hoàn Long',
        departmentId: null,
        departmentName: null,
        cashSourceId: id,
        cashSourceLabel: label,
      });
      const result: IUserLockResult = {
        endedSessionCount: 0,
        standings: [
          custodian('cs-1', 'TM-HL Quỹ tiền mặt Hoàn Long'),
          custodian('cs-2', 'VCB-HL Tiền gửi Vietcombank Hoàn Long'),
        ],
      };
      answerAction('lock', () => HttpResponse.json(result));
      await renderAccount();
      await press('Khóa tài khoản');
      await press('Khóa');

      await screen.findByText(`Đã khóa tài khoản ${NAME}, kết thúc 0 phiên đăng nhập`);
      const titles = screen
        .getAllByRole('status')
        .map((notice) => notice.querySelector('p')?.textContent);
      expect(titles.slice(1)).toEqual([
        'Người này đang là người giữ quỹ của: TM-HL Quỹ tiền mặt Hoàn Long, VCB-HL Tiền gửi Vietcombank Hoàn Long. Hãy chọn người giữ quỹ khác',
      ]);
    });

    it('tells a last administrator why, without the question (2a, R08)', async () => {
      const passwords = answerAction('lock', () => HttpResponse.json(userLockResultFixture));
      await renderAccount({
        ...userDetailFixture,
        lockBlockers: [{ kind: ELastHolderKind.Administrator, companyNames: ['Mindra'] }],
      });
      await press('Khóa tài khoản');

      expect(screen.getByRole('alert')).toHaveTextContent(`${LAST_ADMIN}Tài khoản chưa bị khóa.`);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(passwords).toEqual([]);
    });

    it('tells a last CEO why, naming every company (2b, R09)', async () => {
      await renderAccount({
        ...userDetailFixture,
        lockBlockers: [{ kind: ELastHolderKind.Ceo, companyNames: ['Hoàn Long', 'Mindra'] }],
      });
      await press('Khóa tài khoản');

      expect(screen.getByRole('alert')).toHaveTextContent(LAST_CEO);
    });

    it('reads the account again when the check at save finds a last holder (2a, E01)', async () => {
      answerAction('lock', () => refuse(EApiErrorCode.LastHolder));
      const { setAccount } = await renderAccount();
      await press('Khóa tài khoản');
      setAccount({
        ...userDetailFixture,
        lockBlockers: [{ kind: ELastHolderKind.Administrator, companyNames: ['Mindra'] }],
      });
      await press('Khóa');

      expect(await screen.findByText(LAST_ADMIN)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  describe('unlock', () => {
    const locked = withActions({ canUnlock: true }, { status: EUserAccountStatus.Locked });

    it('asks for the password, then says where the temporary password went (H16)', async () => {
      const passwords = answerAction('unlock', () =>
        HttpResponse.json(temporaryPasswordIssueFixture),
      );
      await renderAccount(locked);
      await press('Mở khóa');

      // The question of v2.39 (H23).
      expect(screen.getByRole('dialog', { name: 'Mở khóa tài khoản' })).toHaveTextContent(
        `Mở khóa tài khoản ${NAME}? Hệ thống sẽ gửi mật khẩu tạm mới tới qc@mindra.vn`,
      );
      expect(
        screen.getByText(
          'Mở khóa tài khoản cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
        ),
      ).toBeInTheDocument();
      await confirmWith('password123');

      expect(
        await screen.findByText(
          `Đã mở khóa tài khoản ${NAME}. Mật khẩu tạm đã gửi tới qc@mindra.vn`,
        ),
      ).toBeInTheDocument();
      expect(passwords).toEqual(['password123']);
    });

    it('says the email could not be sent and what to do, when the send failed', async () => {
      answerAction('unlock', () =>
        HttpResponse.json({ ...temporaryPasswordIssueFixture, isMailed: false }),
      );
      await renderAccount(locked);
      await press('Mở khóa');
      await confirmWith('password123');

      expect(
        await screen.findByText(
          `Đã mở khóa tài khoản ${NAME}. Chưa gửi được mật khẩu tạm tới qc@mindra.vn. Hãy bấm Cấp mật khẩu tạm`,
        ),
      ).toBeInTheDocument();
    });

    it('says inside the dialog that the owner has resigned, with the records (M1a, R11)', async () => {
      answerAction('unlock', () => refuse(EApiErrorCode.UserResigned));
      await renderAccount({
        ...locked,
        resignations: [
          { employeeCode: 'NV015', companyName: 'Hoàn Long', resignationDate: '2027-01-10' },
          { employeeCode: 'NV021', companyName: 'Mindra', resignationDate: '2027-01-12' },
        ],
      });
      await press('Mở khóa');
      await confirmWith('password123');

      const dialog = within(screen.getByRole('dialog', { name: 'Mở khóa tài khoản' }));
      expect(await dialog.findByRole('alert')).toHaveTextContent(
        'Người này đã nghỉ việc. Hãy nhờ người giữ vai trò Nhân sự ghi nhận làm việc lại trước',
      );
      expect(
        dialog.getByText('Hồ sơ NV015 tại Hoàn Long: nghỉ việc từ 10/01/2027.'),
      ).toBeInTheDocument();
      expect(
        dialog.getByText('Hồ sơ NV021 tại Mindra: nghỉ việc từ 12/01/2027.'),
      ).toBeInTheDocument();
      expect(dialog.getByRole('button', { name: 'Xác nhận' })).toBeDisabled();
    });
  });

  describe('an account locked in an emergency (M1b, QT-10a e)', () => {
    const BY_DOCUMENT =
      'Tài khoản này do Tổng giám đốc khóa khẩn. Chỉ mở được theo văn bản của Tổng giám đốc';
    const lockedInEmergency = withActions(
      { canEdit: true, isUnlockByDocumentOnly: true },
      { status: EUserAccountStatus.Locked },
    );

    it('says who locked it and what opens it, where "Mở khóa" would be (H29)', async () => {
      await renderAccount(lockedInEmergency);

      expect(screen.getByText(BY_DOCUMENT)).toBeInTheDocument();
      expect(actionNames()).toEqual(['Sửa']);
    });

    it('says so in English too (H31)', async () => {
      server.use(http.get('*/api/backend/users/:id', () => HttpResponse.json(lockedInEmergency)));
      renderWithProviders(<AccountPage />, { locale: 'en' });

      expect(
        await screen.findByText(
          'This account was locked in an emergency by the CEO. It can only be unlocked by a document signed by the CEO',
        ),
      ).toBeInTheDocument();
    });

    it('keeps the sentence on the page and out of "…", which offers no unlock (E20)', async () => {
      await renderAccount({
        ...lockedInEmergency,
        actions: { ...lockedInEmergency.actions, canEndSessions: true },
      });
      const [phone] = screen.getAllByRole('button', { name: 'Thao tác khác' });
      await userEvent.click(phone as HTMLElement);

      const menu = screen.getByRole('menu');
      expect(within(menu).queryByText(BY_DOCUMENT)).not.toBeInTheDocument();
      expect(within(menu).queryByRole('menuitem', { name: 'Mở khóa' })).not.toBeInTheDocument();
      expect(screen.getByText(BY_DOCUMENT)).toBeInTheDocument();
    });

    it('does not say it of an account locked by hand (H30), nor to someone who only views (E13)', async () => {
      const view = await renderAccount(
        withActions({ canUnlock: true }, { status: EUserAccountStatus.Locked }),
      );
      expect(screen.queryByText(BY_DOCUMENT)).not.toBeInTheDocument();
      view.unmount();

      await renderAccount(withActions({}, { status: EUserAccountStatus.Locked }));
      expect(screen.queryByText(BY_DOCUMENT)).not.toBeInTheDocument();
    });

    it('closes the dialog of a page opened before the lock, says it changed and reads it again (E14)', async () => {
      answerAction('unlock', () => refuse(EApiErrorCode.UserEmergencyLocked));
      const { setAccount } = await renderAccount(
        withActions({ canUnlock: true }, { status: EUserAccountStatus.Locked }),
      );
      await press('Mở khóa');
      setAccount(lockedInEmergency);
      await confirmWith('password123');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Tài khoản đã thay đổi nên không làm được việc này. Thông tin trên trang đã được tải lại',
      );
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(await screen.findByText(BY_DOCUMENT)).toBeInTheDocument();
      expect(actionNames()).toEqual(['Sửa']);
    });
  });

  describe('remove the temporary lock', () => {
    it('lifts it in one click and says so (H17)', async () => {
      let calls = 0;
      server.use(
        http.delete('*/api/backend/users/:id/temporary-lock', () => {
          calls += 1;
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const { setAccount } = await renderAccount(
        withActions({ canRemoveTempLock: true }, { status: EUserAccountStatus.TempLocked }),
      );
      setAccount(withActions({}));
      await press('Gỡ khóa tạm');

      expect(await screen.findByText(`Đã gỡ khóa tạm cho ${NAME}`)).toBeInTheDocument();
      expect(calls).toBe(1);
      await waitFor(() => expect(actionNames()).toEqual([]));
    });
  });

  describe('emergency lock', () => {
    it('warns about the last administrator, asks for the password, then says so (H18)', async () => {
      const passwords = answerAction('emergency-lock', () =>
        HttpResponse.json(userLockResultFixture),
      );
      await renderAccount(
        withActions({ canEmergencyLock: true }, { lastAdministratorOf: ['Hoàn Long', 'Mindra'] }),
      );
      await press('Khóa khẩn');

      expect(screen.getByRole('dialog', { name: 'Khóa khẩn' })).toHaveTextContent(
        `Khóa khẩn tài khoản ${NAME}? 2 phiên đang mở sẽ bị kết thúc. ${NAME} là quản trị viên duy nhất của Hoàn Long, Mindra; sau khi khóa cần ký văn bản để đội phát triển giao quyền quản trị`,
      );
      expect(
        screen.getByText('Khóa khẩn cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn'),
      ).toBeInTheDocument();
      await confirmWith('password123');

      expect(await screen.findByText(`Đã khóa khẩn tài khoản ${NAME}`)).toBeInTheDocument();
      expect(passwords).toEqual(['password123']);
    });

    it('stays on the account, now locked, without the button (K2, v2.39, H25)', async () => {
      answerAction('emergency-lock', () => HttpResponse.json(userLockResultFixture));
      const { setAccount, router } = await renderAccount(withActions({ canEmergencyLock: true }));
      const page = router.state.location.pathname;
      setAccount(withActions({}, { status: EUserAccountStatus.Locked }));
      await press('Khóa khẩn');
      await confirmWith('password123');

      expect(await screen.findByText(`Đã khóa khẩn tài khoản ${NAME}`)).toBeInTheDocument();
      await waitFor(() => expect(actionNames()).not.toContain('Khóa khẩn'));
      expect(router.state.location.pathname).toBe(page);
    });

    it('leaves the last part out when another administrator remains', async () => {
      await renderAccount(withActions({ canEmergencyLock: true }, { openSessionCount: 1 }));
      await press('Khóa khẩn');

      const question = `Khóa khẩn tài khoản ${NAME}? 1 phiên đang mở sẽ bị kết thúc`;
      expect(screen.getByText(question)).toBeInTheDocument();
      expect(screen.getByRole('dialog')).not.toHaveTextContent('quản trị viên duy nhất');
    });

    it('says so when the caller may no longer lock in an emergency (K1a)', async () => {
      answerAction('emergency-lock', () => refuse(EApiErrorCode.EmergencyLockNotAllowed, 403));
      await renderAccount(withActions({ canEmergencyLock: true }));
      await press('Khóa khẩn');
      await confirmWith('password123');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Tài khoản đã thay đổi nên không làm được việc này',
      );
    });
  });

  describe('the change history (FIN-01 UC 4.5 step 7; Figma 1474:196180)', () => {
    const VIEWER = [composePermissionCode(EAuditModule.Fin01, EPermissionAction.View)];
    const openHistory = async (): Promise<void> =>
      userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
    const rowsShown = (): (string | null)[][] =>
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) =>
          within(row)
            .getAllByRole('cell')
            .slice(1)
            .map(({ textContent }) => textContent),
        );

    it('opens on the details, with the history in a tab of its own, in the words of each change (H33, H38)', async () => {
      await renderAccount(userDetailFixture, undefined, VIEWER);
      expect(await screen.findByRole('tab', { name: 'Thông tin chung' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(screen.getByRole('region', { name: 'Thông tin' })).toBeVisible();

      await openHistory();

      await screen.findByRole('row', { name: /Thêm người dùng/ });
      expect(rowsShown()).toEqual([
        ['Quản trị viên', 'Gỡ vai trò', 'Nhân sự tại Mindra', ''],
        ['Quản trị viên', 'Gán vai trò', '', 'Thủ quỹ tiền mặt (Thủ quỹ) tại Mindra'],
        ['Trưởng bộ phận QC', 'Đổi mật khẩu', '', ''],
        ['Quản trị viên', 'Cấp mật khẩu tạm', '', ''],
        ['Quản trị viên', 'Gỡ khóa tạm', '', ''],
        ['Quản trị viên', 'Mở khóa', '', ''],
        ['Giám đốc Mindra', 'Khóa khẩn', '', ''],
        ['Hệ thống', 'Khóa tài khoản', '', ''],
        ['Quản trị viên', 'Đổi pháp nhân mặc định', 'Hoàn Long', 'Mindra'],
        ['Quản trị viên', 'Đổi số điện thoại', '', '0912 345 678'],
        ['Quản trị viên', 'Đổi email', 'cu@mindra.vn', 'qc@mindra.vn'],
        ['Quản trị viên', 'Đổi họ tên', 'QC', 'Trưởng bộ phận QC'],
        ['Hệ thống', 'Thêm người dùng', '', 'QC · cu@mindra.vn'],
      ]);
    });

    it('takes the details off the screen while the history shows', async () => {
      await renderAccount(userDetailFixture, undefined, VIEWER);
      await openHistory();

      const [details] = screen.getAllByRole('tabpanel', { hidden: true });
      expect(details).toHaveAttribute('hidden');
      expect(details).toHaveClass(styles.detail ?? '');
      // jsdom reads no stylesheet: `hidden` does nothing on a flex column unless a rule says so.
      const css = readFileSync(path.join(import.meta.dirname, 'user.module.css'), 'utf8');
      expect(css).toMatch(/\.detail\[hidden\]\s*\{\s*display:\s*none;/);
    });

    it('has neither history nor roles for someone who opens the page without the View cell (R24, H46)', async () => {
      await renderAccount(withActions({ canEmergencyLock: true }));

      expect(await screen.findByRole('region', { name: 'Thông tin' })).toBeInTheDocument();
      expect(screen.queryByRole('tab')).not.toBeInTheDocument();
      expect(
        screen.queryByRole('region', { name: 'Vai trò theo pháp nhân' }),
      ).not.toBeInTheDocument();
      expect(actionNames()).toEqual(['Khóa khẩn']);
    });

    it('sends the days chosen, both, one or none (H39)', async () => {
      const queries: string[] = [];
      server.use(
        http.get('*/api/backend/users/:id/history', ({ request }) => {
          queries.push(new URL(request.url).search);
          return HttpResponse.json(composeHistoryPage([]));
        }),
      );
      await renderAccount(userDetailFixture, undefined, VIEWER);
      await openHistory();
      await userEvent.type(screen.getByRole('textbox', { name: 'Từ ngày' }), '05/01/2027{Enter}');

      await waitFor(() =>
        expect(queries).toEqual(['?page=1&limit=20', '?page=1&limit=20&from=2027-01-05']),
      );
    });

    it('reads the history again after an edit, a lock, and each time the tab opens (H40, L-004)', async () => {
      let reads = 0;
      server.use(
        http.get('*/api/backend/users/:id/history', () => {
          reads += 1;
          return HttpResponse.json(
            composeHistoryPage(
              Array.from({ length: reads }, () =>
                composeHistoryEntry({ change: ERecordHistoryChange.Unlocked }),
              ),
            ),
          );
        }),
      );
      answerAction('lock', () => HttpResponse.json(userLockResultFixture));
      await renderAccount(withActions({ canEdit: true, canLock: true }), undefined, VIEWER);
      await openHistory();
      expect(await screen.findByText('1 mốc, mới nhất ở trên')).toBeInTheDocument();

      await press('Khóa tài khoản');
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Khóa' }),
      );
      expect(await screen.findByText('2 mốc, mới nhất ở trên')).toBeInTheDocument();

      await press('Sửa');
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu' }),
      );
      expect(await screen.findByText('3 mốc, mới nhất ở trên')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('tab', { name: 'Thông tin chung' }));
      await openHistory();
      expect(await screen.findByText('4 mốc, mới nhất ở trên')).toBeInTheDocument();
    });

    it('keeps the details usable when the history cannot be read (R33)', async () => {
      server.use(
        http.get('*/api/backend/users/:id/history', () =>
          HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 }),
        ),
      );
      await renderAccount(userDetailFixture, undefined, VIEWER);
      await openHistory();

      expect(await screen.findByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('tab', { name: 'Thông tin chung' }));
      expect(screen.getByRole('region', { name: 'Thông tin' })).toBeVisible();
    });
  });
});
