import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EPartnerCodeChangeStepStatus,
  EPermissionAction,
  PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  mindraFixture,
  partnerCodeChangeApprovedFixture,
  partnerCodeChangeAtChiefAccountantFixture,
  partnerCodeChangeFixture,
  partnerCodeChangeMergedFixture,
  partnerCodeChangeRejectedFixture,
  partnerCodeChangeWithdrawnFixture,
  passMillisecond,
  refuseLate,
  renderWithProviders,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerCodeChangePage } from './partner-code-change-page';

import type { IPartnerCodeChange } from '@finny/shared';

const REJECT_REASON = 'Mã DT00210 đã dành cho nhóm khách hàng xuất khẩu';
const STOPPED_MINDRA = { id: mindraFixture.id, code: 'MDR', name: 'Mindra', isActive: false };
/** MSG-CHUNG-08. */
const MINDRA_INACTIVE =
  'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại';
/** MSG-CHUNG-04. */
const DECIDED_BY_OTHERS = 'Việc này vừa được người khác làm. Hãy tải lại trang';
/** MSG-CHUNG-36 (UC 4.10 6c). */
const ROLLED_BACK = 'Đổi mã không thành công, dữ liệu chưa thay đổi. Hãy thử lại';
/** MSG-CHUNG-33. */
const BROKE_DOWN =
  'Hệ thống gặp lỗi, mã tra cứu req-4f2a. Hãy thử lại hoặc gửi mã này cho quản trị viên';
/** UC 4.10 8. */
const MISA_REMINDER = 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200';
/** UC 4.10 4d. */
const KEPT_OFF_CEO_STEP =
  'Bạn đã duyệt bước kế toán trưởng của yêu cầu này nên không duyệt bước Tổng giám đốc. ' +
  'Yêu cầu chờ Tổng giám đốc khác';
/** UC 4.10 3d (BA-Q-103), in the corner of the screen. */
const WITHDRAWN = 'Đã rút đề nghị đổi mã DT00126 thành DT00200';
const VIEW_PARTNERS = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
/** The last step waits, for the one who opens it. */
const waitingForCeo: IPartnerCodeChange = {
  ...partnerCodeChangeFixture,
  viewer: { canWithdraw: false, decidableRole: ECompanyRole.Ceo, isKeptOffCeoStep: false },
};

/** The same, opened by its sender, whom nobody else can stand in for (UC 4.10 4g). */
const waitingForItsSender: IPartnerCodeChange = {
  ...partnerCodeChangeFixture,
  viewer: { ...partnerCodeChangeFixture.viewer, decidableRole: ECompanyRole.Ceo },
};

/** `pcc-1` once the CEO's step is approved, by the viewer or by another CEO. */
const approvedByAnotherCeo: IPartnerCodeChange = {
  ...partnerCodeChangeApprovedFixture,
  id: 'pcc-1',
};
const viewerRef = { id: sessionUserFixture.id, name: sessionUserFixture.name };
const approvedByViewer: IPartnerCodeChange = {
  ...approvedByAnotherCeo,
  steps: approvedByAnotherCeo.steps.map((step) =>
    step.role === ECompanyRole.Ceo ? { ...step, decidedBy: viewerRef } : step,
  ),
};

/** The viewer approved the chief accountant's step, and would decide the last one but for that. */
const waitingForAnotherCeo: IPartnerCodeChange = {
  ...partnerCodeChangeAtChiefAccountantFixture,
  steps: partnerCodeChangeAtChiefAccountantFixture.steps.map((step) => ({
    ...step,
    status:
      step.role === ECompanyRole.Ceo
        ? EPartnerCodeChangeStepStatus.Waiting
        : EPartnerCodeChangeStepStatus.Approved,
  })),
  viewer: { canWithdraw: false, decidableRole: null, isKeptOffCeoStep: true },
};

/**
 * Lets the viewer see the partner directory. Opening, approving and withdrawing a request need no
 * cell of FIN-03 (Q21), so the default viewer has none.
 */
const allowViewingPartners = (): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions: [VIEW_PARTNERS] }),
    ),
  );
};

/** The page on the path the router gives it, in the words of design 4.10. */
const renderAt = (id: string, locale: 'vi' | 'en' = 'vi') =>
  renderWithProviders(
    <Routes>
      <Route element={<PartnerCodeChangePage />} path="catalogs/partners/code-changes/:changeId" />
    </Routes>,
    { locale, route: `/catalogs/partners/code-changes/${id}` },
  );

const answerChange = (change: IPartnerCodeChange): void => {
  server.use(http.get('*/partner-code-changes/:id', () => HttpResponse.json(change)));
};

const failRead = (): void => {
  server.use(http.get('*/partner-code-changes/:id', () => HttpResponse.json({}, { status: 500 })));
};

/**
 * Every command fails in the server. `readAgain` sets what the page reads then: the request as it
 * was by default, the command being undone whole.
 */
const failCommands = (readAgain: () => void = () => {}): void => {
  server.use(
    http.post('*/partner-code-changes/:id/*', () => {
      readAgain();
      return HttpResponse.json(
        { code: EApiErrorCode.Internal, message: 'Boom', requestId: 'req-4f2a' },
        { status: 500 },
      );
    }),
  );
};

/** Holds `command` until it is released; the default handlers answer it then. */
const holdCommand = (command: 'withdraw' | 'approve' | 'reject') => {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  server.use(
    http.post(`*/partner-code-changes/:id/${command}`, async () => {
      await promise;
    }),
  );
  return { release: () => resolve(undefined) };
};

/** Keeps the body of every command sent to `path`, which the default handlers answer. */
const watchCommand = (path: string) => {
  const bodies: unknown[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'POST' || !request.url.endsWith(path)) return;
    void request
      .clone()
      .text()
      .then((text) => bodies.push(text === '' ? null : JSON.parse(text)));
  });
  return bodies;
};

/** The badge beside the title. A step may carry the same words. */
const getStatus = () => screen.getByRole('heading', { level: 1 }).nextElementSibling;

/** The cells of the grid row of a step. */
const getStepCells = (step: string) =>
  within(screen.getByRole('row', { name: new RegExp(`^${step}`) }))
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

beforeAll(stubModalDialogs);

afterEach(() => {
  server.events.removeAllListeners();
  vi.unstubAllGlobals();
});

describe('PartnerCodeChangePage', () => {
  it('shows a waiting request to its sender as design 4.10 draws it', async () => {
    stubViewportWidth(1440);
    allowViewingPartners();
    renderAt('pcc-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Yêu cầu đổi mã' }),
    ).toBeInTheDocument();
    expect(getStatus()).toHaveTextContent('Chờ duyệt');
    expect(screen.getByText('Công ty CP In Hoa Sen')).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Đường dẫn' })).getByText('Yêu cầu đổi mã'),
    ).toHaveAttribute('aria-current', 'page');

    const request = screen.getByRole('region', { name: 'Yêu cầu' });
    expect(
      within(request)
        .getAllByRole('definition')
        .map((value) => value.textContent),
    ).toEqual([
      'Hoàn Long',
      'DT00126',
      'DT00200',
      'Thống nhất mã với hợp đồng khung năm 2027',
      // Times are in Vietnam time: the fixture sent it at 02:00 UTC.
      'Kế toán trưởng, 15/01/2027 09:00',
      'Lưu lại, tìm DT00126 vẫn ra đối tác',
    ]);

    const steps = screen.getByRole('region', { name: 'Các bước duyệt' });
    expect(
      within(steps)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Bước', 'Người làm', 'Kết quả', 'Thời điểm', 'Ghi chú']);
    expect(getStepCells('Bước kế toán trưởng')).toEqual([
      'Bước kế toán trưởng',
      '',
      'Bỏ qua',
      '',
      'Bỏ qua, người gửi giữ vai trò Kế toán trưởng',
    ]);
    expect(getStepCells('Bước Tổng giám đốc')).toEqual([
      'Bước Tổng giám đốc',
      'Tổng giám đốc Hoàn Long',
      'Đang chờ',
      '',
      '',
    ]);

    expect(screen.getByRole('button', { name: 'Rút đề nghị' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await waitFor(() => expect(document.title).toContain('Yêu cầu đổi mã DT00126 thành DT00200'));
  });

  it('keeps three columns of the steps on a tablet', async () => {
    stubViewportWidth(768);
    renderAt('pcc-1');

    const steps = await screen.findByRole('region', { name: 'Các bước duyệt' });
    expect(
      within(steps)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Bước', 'Người làm', 'Kết quả']);
  });

  it('lists the steps on a phone, who decided and when under the name of each', async () => {
    renderAt('pcc-3');

    const steps = await screen.findByRole('region', { name: 'Các bước duyệt' });
    expect(within(steps).queryByRole('table')).not.toBeInTheDocument();
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Bước kế toán trưởngBỏ qua, người gửi giữ vai trò Kế toán trưởngBỏ qua',
      'Bước Tổng giám đốcTổng giám đốc Hoàn Long · 16/01/2027 10:30Đã duyệt',
    ]);
    expect(getStatus()).toHaveTextContent('Đã duyệt');
    // The reminder is for the one who has just approved, not for whoever opens the request later.
    expect(screen.queryByText(/Nhớ đổi mã này bên MISA/)).not.toBeInTheDocument();
  });

  it('withdraws the request once its sender confirms (UC 4.10 3d)', async () => {
    const withdrawals = watchCommand('/partner-code-changes/pcc-1/withdraw');
    renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Rút đề nghị' }));
    const dialog = screen.getByRole('dialog', {
      name: 'Rút đề nghị đổi mã DT00126 thành DT00200?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rút đề nghị' }));

    const done = await screen.findByText(WITHDRAWN);
    expect(screen.getByRole('article')).not.toContainElement(done);
    expect(getStatus()).toHaveTextContent('Đã rút');
    // The code and the name of the request stay as they were (BA-Q-103).
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Yêu cầu đổi mã');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rút đề nghị' })).not.toBeInTheDocument();
    // No code changes, so nothing is said about the old code.
    expect(screen.queryByText('Mã cũ sau khi đổi')).not.toBeInTheDocument();
    expect(withdrawals).toEqual([null]);
  });

  it('leaves the request as it is on "Không"', async () => {
    const withdrawals = watchCommand('/partner-code-changes/pcc-1/withdraw');
    renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Rút đề nghị' }));
    await userEvent.click(screen.getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(getStatus()).toHaveTextContent('Chờ duyệt');
    expect(screen.queryByText(WITHDRAWN)).not.toBeInTheDocument();
    expect(withdrawals).toEqual([]);
  });

  it('waits for a withdrawal on its way: it cannot be called back', async () => {
    const withdrawals = watchCommand('/partner-code-changes/pcc-1/withdraw');
    const withdrawal = holdCommand('withdraw');
    renderAt('pcc-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Rút đề nghị' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Rút đề nghị' }));

    expect(await dialog.findByRole('button', { name: 'Đang rút…' })).toBeDisabled();
    await userEvent.click(dialog.getByRole('button', { name: 'Không' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    withdrawal.release();
    expect(await screen.findByText(WITHDRAWN)).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(withdrawals).toEqual([null]);
  });

  it('closes the dialog, with no failure left, on a withdrawal that went through all the same', async () => {
    failCommands(() => answerChange({ ...partnerCodeChangeWithdrawnFixture, id: 'pcc-1' }));
    renderAt('pcc-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Rút đề nghị' }));

    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Rút đề nghị' }));

    await waitFor(() => expect(getStatus()).toHaveTextContent('Đã rút'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['Duyệt', 'approve', 'Đang duyệt…', 'Đã duyệt'],
    ['Từ chối', 'reject', 'Đang từ chối…', 'Từ chối'],
  ] as const)(
    'holds "Rút đề nghị" while its sender\'s own "%s" is on its way (UC 4.10 4g)',
    async (name, command, sending, status) => {
      answerChange(waitingForItsSender);
      const decision = holdCommand(command);
      renderAt('pcc-1');
      await userEvent.type(await screen.findByLabelText('Lý do'), 'Sai mã');
      await userEvent.click(screen.getByRole('button', { name }));

      expect(await screen.findByRole('button', { name: sending })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Rút đề nghị' })).toBeDisabled();

      decision.release();
      await waitFor(() => expect(getStatus()).toHaveTextContent(status));
    },
  );

  it('drops why the approval of its sender failed once they withdraw instead (UC 4.10 4g)', async () => {
    answerChange(waitingForItsSender);
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeTaken }, { status: 409 }),
      ),
    );
    renderAt('pcc-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/^Chưa thực hiện được thao tác/);

    await userEvent.click(screen.getByRole('button', { name: 'Rút đề nghị' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Rút đề nghị' }));

    await waitFor(() => expect(getStatus()).toHaveTextContent('Đã rút'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that someone else was first, whatever its sender failed to do before (UC 4.10 4g)', async () => {
    answerChange(waitingForItsSender);
    failCommands();
    renderAt('pcc-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(ROLLED_BACK));
    server.use(
      http.post('*/partner-code-changes/:id/withdraw', () => {
        answerChange(approvedByAnotherCeo);
        return HttpResponse.json({ code: EApiErrorCode.PartnerCodeChangeDecided }, { status: 409 });
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Rút đề nghị' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Rút đề nghị' }));

    await waitFor(() => expect(getStatus()).toHaveTextContent('Đã duyệt'));
    expect(screen.getByText(DECIDED_BY_OTHERS)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers its sender the last step too when nobody else can decide it (UC 4.10 4g)', async () => {
    const approvals = watchCommand('/partner-code-changes/pcc-1/approve');
    answerChange(waitingForItsSender);
    renderAt('pcc-1');

    const decision = await screen.findByRole('region', { name: 'Duyệt bước Tổng giám đốc' });
    expect(
      within(decision).getByText('Bạn duyệt với vai trò Tổng giám đốc Hoàn Long'),
    ).toBeInTheDocument();
    expect(within(decision).getByRole('button', { name: 'Từ chối' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /^Rút/ })).toBeInTheDocument();
    // Their one approval changes the code, not the sending of the request.
    expect(getStatus()).toHaveTextContent('Chờ duyệt');
    await userEvent.click(within(decision).getByRole('button', { name: 'Duyệt' }));

    await waitFor(() => expect(getStatus()).toHaveTextContent('Đã duyệt'));
    expect(approvals).toEqual([{ role: ECompanyRole.Ceo }]);
    expect(
      screen.queryByRole('region', { name: 'Duyệt bước Tổng giám đốc' }),
    ).not.toBeInTheDocument();
  });

  it('says so when someone decided the request before the withdrawal', async () => {
    renderAt('pcc-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Rút đề nghị' }));
    answerChange({ ...partnerCodeChangeApprovedFixture, id: 'pcc-1' });
    server.use(
      http.post('*/partner-code-changes/:id/withdraw', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeChangeDecided }, { status: 409 }),
      ),
    );

    const dialog = screen.getByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Rút đề nghị' }));

    expect(await screen.findByText(DECIDED_BY_OTHERS)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(getStatus()).toHaveTextContent('Đã duyệt'));
    expect(screen.queryByText(/Nhớ đổi mã này bên MISA/)).not.toBeInTheDocument();
    expect(screen.queryByText(WITHDRAWN)).not.toBeInTheDocument();
  });

  it('offers the approver whose turn it is the step to decide', async () => {
    renderAt('pcc-2');

    const decision = await screen.findByRole('region', { name: 'Duyệt bước kế toán trưởng' });
    expect(
      within(decision).getByText('Bạn duyệt với vai trò Kế toán trưởng Hoàn Long'),
    ).toBeInTheDocument();
    expect(within(decision).getByLabelText('Lý do')).toHaveAttribute(
      'placeholder',
      'Bắt buộc khi từ chối',
    );
    expect(screen.queryByRole('button', { name: 'Rút đề nghị' })).not.toBeInTheDocument();
  });

  it('asks for the reason before it rejects (UC 4.10 4a)', async () => {
    const rejections = watchCommand('/partner-code-changes/pcc-2/reject');
    renderAt('pcc-2');

    await userEvent.click(await screen.findByRole('button', { name: 'Từ chối' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa nhập Lý do. Hãy nhập Lý do');
    expect(screen.getByLabelText('Lý do')).toBeInvalid();
    expect(rejections).toEqual([]);
  });

  it('cuts a reason pasted longer than the box allows, and says so (MSG-CHUNG-20)', async () => {
    const rejections = watchCommand('/partner-code-changes/pcc-2/reject');
    renderAt('pcc-2');
    const longest = 'x'.repeat(PARTNER_CODE_CHANGE_REJECT_REASON_MAX_LENGTH);

    await userEvent.click(await screen.findByLabelText('Lý do'));
    await userEvent.paste(`${longest}x`);

    expect(
      await screen.findByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối' }));
    await waitFor(() =>
      expect(rejections).toEqual([{ role: ECompanyRole.ChiefAccountant, reason: longest }]),
    );
  });

  it('rejects with the reason, and tells it above the cards', async () => {
    const rejections = watchCommand('/partner-code-changes/pcc-2/reject');
    renderAt('pcc-2');

    await userEvent.type(await screen.findByLabelText('Lý do'), `  ${REJECT_REASON} `);
    await userEvent.click(screen.getByRole('button', { name: 'Từ chối' }));

    await waitFor(() => expect(getStatus()).toHaveTextContent('Từ chối'));
    expect(rejections).toEqual([{ role: ECompanyRole.ChiefAccountant, reason: REJECT_REASON }]);
    expect(
      screen.getByText('Kế toán trưởng Hoàn Long đã từ chối yêu cầu').closest('[role="status"]'),
    ).toHaveTextContent(REJECT_REASON);
    expect(
      screen.getByText('Đã từ chối yêu cầu đổi mã DT00127 thành DT00210. Người gửi đã được báo'),
    ).toBeVisible();
    expect(
      screen.queryByRole('region', { name: 'Duyệt bước kế toán trưởng' }),
    ).not.toBeInTheDocument();
  });

  it('rejects on Enter in the reason box: it never approves', async () => {
    const approvals = watchCommand('/partner-code-changes/pcc-2/approve');
    const rejections = watchCommand('/partner-code-changes/pcc-2/reject');
    renderAt('pcc-2');

    await userEvent.type(await screen.findByLabelText('Lý do'), 'Sai mã{Enter}');

    await waitFor(() => expect(getStatus()).toHaveTextContent('Từ chối'));
    expect(rejections).toEqual([{ role: ECompanyRole.ChiefAccountant, reason: 'Sai mã' }]);
    expect(approvals).toEqual([]);
  });

  it('reminds the one who approved the last step to change the code in MISA (UC 4.10 8)', async () => {
    const approvals = watchCommand('/partner-code-changes/pcc-1/approve');
    answerChange(waitingForCeo);
    renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

    await waitFor(() => expect(getStatus()).toHaveTextContent('Đã duyệt'));
    expect(approvals).toEqual([{ role: ECompanyRole.Ceo }]);
    // It shows once, and the button pressed is gone: it takes the focus, for a screen reader.
    expect(screen.getByText(MISA_REMINDER).closest('[role="status"]')).toHaveFocus();
    expect(screen.getByText('Đã duyệt bước Tổng giám đốc. Mã đổi thành DT00200')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
  });

  it('approves without the reason an earlier "Từ chối" asked for', async () => {
    // The next step waits after this one, so MISA is not due yet.
    const viewer = { canWithdraw: false, decidableRole: null };
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ ...waitingForAnotherCeo, viewer }),
      ),
    );
    renderAt('pcc-2');

    await userEvent.click(await screen.findByRole('button', { name: 'Từ chối' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Duyệt' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument(),
    );
    expect(getStatus()).toHaveTextContent('Chờ duyệt');
    // Who decides next, as the toast tells the approver (UC 4.10 4).
    expect(
      await screen.findByText(
        'Đã duyệt bước kế toán trưởng. Yêu cầu chuyển sang Tổng giám đốc Hoàn Long',
      ),
    ).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText(/Nhớ đổi mã này bên MISA/)).not.toBeInTheDocument();
  });

  it('says why an approval was not carried out, and keeps the step to decide', async () => {
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.Forbidden }, { status: 403 }),
      ),
    );
    renderAt('pcc-2');

    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa thực hiện được thao tác');
    expect(alert).toHaveTextContent('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên');
    expect(screen.getByRole('button', { name: 'Duyệt' })).toBeEnabled();
  });

  it('says when another partner took the new code before the last approval: the request waits on', async () => {
    answerChange(waitingForCeo);
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeTaken }, { status: 409 }),
      ),
    );
    renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa thực hiện được thao tác');
    expect(alert).toHaveTextContent(
      'Mã DT00200 đã được đối tác khác dùng. Hãy từ chối yêu cầu để người gửi nhập mã khác',
    );
    expect(getStatus()).toHaveTextContent('Chờ duyệt');
    expect(screen.getByRole('button', { name: 'Từ chối' })).toBeEnabled();
  });

  it('says that nothing changed when the last approval broke down halfway (UC 4.10 6c)', async () => {
    answerChange(waitingForCeo);
    failCommands();
    renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(ROLLED_BACK));
    expect(getStatus()).toHaveTextContent('Chờ duyệt');
    expect(screen.queryByText(/Mã đổi thành/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duyệt' })).toBeEnabled();
  });

  it('does not say that nothing changed before the request is read again (UC 4.10 6c)', async () => {
    answerChange(waitingForCeo);
    failCommands(failRead);
    const { queryClient } = renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(BROKE_DOWN);
    expect(screen.queryByText(ROLLED_BACK)).not.toBeInTheDocument();

    answerChange(waitingForCeo);
    await act(async () => queryClient.refetchQueries({ type: 'active' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(ROLLED_BACK));
  });

  it('tells the failure at once, but goes by no reading older than it (UC 4.10 6c)', async () => {
    answerChange(waitingForCeo);
    const approval = Promise.withResolvers<undefined>();
    const reading = Promise.withResolvers<undefined>();
    server.use(
      http.post('*/partner-code-changes/:id/approve', async () => {
        await approval.promise;
        server.use(
          http.get('*/partner-code-changes/:id', async () => {
            await reading.promise;
            return HttpResponse.json(waitingForCeo);
          }),
        );
        return HttpResponse.json(
          { code: EApiErrorCode.Internal, message: 'Boom', requestId: 'req-4f2a' },
          { status: 500 },
        );
      }),
    );
    const { queryClient } = renderAt('pcc-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));
    expect(await screen.findByRole('button', { name: 'Đang duyệt…' })).toBeDisabled();
    await act(async () => queryClient.refetchQueries({ type: 'active' }));
    await passMillisecond();

    approval.resolve(undefined);

    expect(await screen.findByRole('alert')).toHaveTextContent(BROKE_DOWN);
    expect(screen.getByRole('button', { name: 'Duyệt' })).toBeEnabled();
    reading.resolve(undefined);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(ROLLED_BACK));
  });

  it('reminds of MISA, with no failure left, after a last approval that went through all the same', async () => {
    answerChange(waitingForCeo);
    failCommands(() => answerChange(approvedByViewer));
    renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

    await waitFor(() => expect(getStatus()).toHaveTextContent('Đã duyệt'));
    expect(await screen.findByText(MISA_REMINDER)).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['another CEO', 'the last step', waitingForCeo, approvedByAnotherCeo],
    [
      'the CEO after them',
      'the first step',
      { ...partnerCodeChangeAtChiefAccountantFixture, id: 'pcc-1' },
      {
        ...approvedByAnotherCeo,
        steps: approvedByAnotherCeo.steps.map((step) =>
          step.role === ECompanyRole.ChiefAccountant
            ? { ...step, status: EPartnerCodeChangeStepStatus.Approved, decidedBy: viewerRef }
            : step,
        ),
      },
    ],
  ])(
    'leaves the reminder of MISA to %s when the approval of %s ended without an answer',
    async (_who, _step, change, after) => {
      answerChange(change);
      failCommands(() => answerChange(after));
      renderAt('pcc-1');

      await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

      await waitFor(() => expect(getStatus()).toHaveTextContent('Đã duyệt'));
      expect(screen.queryByText(/Nhớ đổi mã này bên MISA/)).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it.each([
    ['approval of the first step', partnerCodeChangeAtChiefAccountantFixture, 'Duyệt'],
    ['rejection at the last step', waitingForCeo, 'Từ chối'],
  ])('does not speak of the code when it was the %s that failed', async (_what, change, name) => {
    answerChange(change);
    failCommands();
    const { queryClient } = renderAt(change.id);

    await userEvent.type(await screen.findByLabelText('Lý do'), 'Sai mã');
    await userEvent.click(screen.getByRole('button', { name }));

    const alert = await screen.findByRole('alert');
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(alert).toHaveTextContent(BROKE_DOWN);
    expect(screen.queryByText(ROLLED_BACK)).not.toBeInTheDocument();
  });

  it('tells whoever approved the step before why the last one is not theirs (UC 4.10 4d)', async () => {
    answerChange(waitingForAnotherCeo);
    renderAt('pcc-2');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(KEPT_OFF_CEO_STEP));
    expect(getStatus()).toHaveTextContent('Chờ duyệt');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('drops why a decision failed once the card asks for the reason itself', async () => {
    server.use(
      http.post('*/partner-code-changes/:id/approve', () =>
        HttpResponse.json({ code: EApiErrorCode.Forbidden }, { status: 403 }),
      ),
    );
    renderAt('pcc-2');
    await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));
    expect(await screen.findByText('Chưa thực hiện được thao tác')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Từ chối' }));

    expect(await screen.findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
    expect(screen.queryByText('Chưa thực hiện được thao tác')).not.toBeInTheDocument();
  });

  it.each(['Duyệt', 'Từ chối'])('gives the focus back to "%s" once refused', async (name) => {
    server.use(http.post('*/partner-code-changes/:id/*', refuseLate));
    renderAt('pcc-2');
    await userEvent.type(await screen.findByLabelText('Lý do'), 'Sai mã');

    await userEvent.click(screen.getByRole('button', { name }));

    expect(await screen.findByText('Chưa thực hiện được thao tác')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name })).toHaveFocus());
  });

  it('gives the focus back to "Rút đề nghị" in the dialog once refused', async () => {
    server.use(http.post('*/partner-code-changes/:id/withdraw', refuseLate));
    renderAt('pcc-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Rút đề nghị' }));
    const dialog = screen.getByRole('dialog');
    const withdraw = within(dialog).getByRole('button', { name: 'Rút đề nghị' });

    await userEvent.click(withdraw);

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    await waitFor(() => expect(withdraw).toHaveFocus());
  });

  it('shows who rejected a request, when and why', async () => {
    stubViewportWidth(1440);
    renderAt('pcc-4');

    expect(await screen.findByRole('status')).toHaveTextContent(
      `Kế toán trưởng Hoàn Long đã từ chối yêu cầu${REJECT_REASON}`,
    );
    expect(getStatus()).toHaveTextContent('Từ chối');
    expect(getStepCells('Bước kế toán trưởng')).toEqual([
      'Bước kế toán trưởng',
      'Kế toán trưởng Hoàn Long',
      'Từ chối',
      '16/01/2027 08:15',
      REJECT_REASON,
    ]);
    // The request closed before this step: nobody decides it.
    expect(getStepCells('Bước Tổng giám đốc')).toEqual(['Bước Tổng giám đốc', '', '—', '', '']);
  });

  it('says where the partner went when a merge rejected the request (UC 4.10 6a)', async () => {
    allowViewingPartners();
    renderAt('pcc-6');

    expect(await screen.findByRole('status')).toHaveTextContent('Đối tác đã gộp vào DT00125');
    expect(
      screen.getByRole('link', { name: 'Mở DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/pt-125');
    expect(getStatus()).toHaveTextContent('Từ chối');
  });

  it('says that the partner was deleted when its deletion rejected the request (UC 4.10 6b)', async () => {
    allowViewingPartners();
    answerChange({
      ...partnerCodeChangeMergedFixture,
      mergedInto: null,
      isPartnerDeleted: true,
    });
    renderAt(partnerCodeChangeMergedFixture.id);

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Đối tác DT00127 đã bị xóa. Yêu cầu này đã tự bị từ chối',
    );
    expect(getStatus()).toHaveTextContent('Từ chối');
    // Its page no longer opens: the breadcrumb leads to the directory, nothing to the partner.
    const page = within(screen.getByRole('article'));
    expect(await page.findByRole('navigation', { name: 'Đường dẫn' })).toBeInTheDocument();
    page.getAllByRole('link').forEach((link) => {
      expect(link).not.toHaveAttribute('href', expect.stringContaining('pt-127'));
    });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('still says who rejected the request, and why, once its partner is deleted (UC 4.10 4a)', async () => {
    answerChange({ ...partnerCodeChangeRejectedFixture, isPartnerDeleted: true });
    renderAt('pcc-4');

    expect(await screen.findByRole('status')).toHaveTextContent(
      `Kế toán trưởng Hoàn Long đã từ chối yêu cầu${REJECT_REASON}`,
    );
    expect(screen.queryByText(/đã bị xóa/)).not.toBeInTheDocument();
  });

  it('lets an approver without the View cell of FIN-03 decide, with no way into the directory', async () => {
    renderAt('pcc-2');

    expect(
      await screen.findByRole('region', { name: 'Duyệt bước kế toán trưởng' }),
    ).toBeInTheDocument();
    // UC 4.1 4b: the partner pages would turn this viewer away.
    expect(screen.queryByRole('navigation', { name: 'Đường dẫn' })).not.toBeInTheDocument();
  });

  it('names the partner a merge kept, with no link, to a viewer without the View cell', async () => {
    renderAt('pcc-6');

    expect(await screen.findByRole('status')).toHaveTextContent('Đối tác đã gộp vào DT00125');
    expect(screen.queryByRole('link', { name: /DT00125/ })).not.toBeInTheDocument();
  });

  it.each([
    ['its sender', partnerCodeChangeFixture],
    ['its approver', partnerCodeChangeAtChiefAccountantFixture],
  ])(
    'lets %s do nothing while the company is inactive, which it names (UC 4.10 4f, TASK-1334 H13, E21)',
    async (_viewer, change) => {
      answerChange({ ...change, company: STOPPED_MINDRA });
      renderAt(change.id);

      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(MINDRA_INACTIVE));
      expect(getStatus()).toHaveTextContent('Chờ duyệt');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    },
  );

  it('names the inactive company as the list of requests does: by its short name (TASK-1334)', async () => {
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([{ ...mindraFixture, name: 'Công ty CP Mindra', shortName: 'Mindra' }]),
      ),
    );
    answerChange({
      ...partnerCodeChangeFixture,
      company: { ...STOPPED_MINDRA, name: 'Công ty CP Mindra' },
    });
    renderAt('pcc-1');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(MINDRA_INACTIVE));
  });

  it('says it in English too (TASK-1334 E28)', async () => {
    answerChange({ ...partnerCodeChangeFixture, company: STOPPED_MINDRA });
    renderAt('pcc-1', 'en');

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Mindra is inactive, so it can only be viewed. Wait until the company is active again',
    );
  });

  describe('when the company stopped before "Duyệt" was pressed (TASK-1334 R16)', () => {
    const waiting = {
      ...partnerCodeChangeAtChiefAccountantFixture,
      company: { ...STOPPED_MINDRA, isActive: true },
    };
    const stopped = { ...waiting, company: STOPPED_MINDRA };

    /** Presses `name`, which is refused with `code`; `readAgain` sets what the page reads then. */
    const decideRefused = async (code: EApiErrorCode, readAgain: () => void, name = 'Duyệt') => {
      answerChange(waiting);
      server.use(
        http.post('*/partner-code-changes/:id/*', () => {
          readAgain();
          return HttpResponse.json({ code }, { status: 403 });
        }),
      );
      const { queryClient } = renderAt('pcc-2');
      await userEvent.type(await screen.findByLabelText('Lý do'), 'Sai mã');
      await userEvent.click(screen.getByRole('button', { name }));
      return {
        readOnceMore: async () => act(async () => queryClient.refetchQueries({ type: 'active' })),
      };
    };

    it('says why once, and offers nothing more', async () => {
      await decideRefused(EApiErrorCode.CompanyInactive, () => answerChange(stopped));

      await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument());
      expect(screen.getAllByText(MINDRA_INACTIVE)).toHaveLength(1);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(getStatus()).toHaveTextContent('Chờ duyệt');
    });

    it.each(['Duyệt', 'Từ chối'])(
      'still says why "%s" was refused when nothing could be read again, until it is',
      async (name) => {
        const { readOnceMore } = await decideRefused(EApiErrorCode.CompanyInactive, failRead, name);

        expect(await screen.findByRole('alert')).toHaveTextContent(MINDRA_INACTIVE);
        await readOnceMore();
        expect(screen.getByRole('alert')).toHaveTextContent(MINDRA_INACTIVE);

        answerChange(waiting);
        await readOnceMore();
        await waitFor(() => expect(screen.queryByText(MINDRA_INACTIVE)).not.toBeInTheDocument());
        expect(screen.getByRole('button', { name: 'Duyệt' })).toBeEnabled();
      },
    );

    it('takes it back once the company is read as active again', async () => {
      const { readOnceMore } = await decideRefused(EApiErrorCode.CompanyInactive, () =>
        answerChange(stopped),
      );
      await screen.findByText(MINDRA_INACTIVE);

      answerChange(waiting);
      await readOnceMore();

      expect(await screen.findByRole('button', { name: 'Duyệt' })).toBeEnabled();
      expect(screen.queryByText(MINDRA_INACTIVE)).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('keeps any other failure, whatever is read after it', async () => {
      const { readOnceMore } = await decideRefused(EApiErrorCode.PartnerCodeTaken, () => {});
      await screen.findByRole('alert');

      await readOnceMore();

      expect(screen.getByRole('alert')).toHaveTextContent('Mã DT00210 đã được đối tác khác dùng');
    });
  });

  it('says why "Rút đề nghị" did nothing when the company stopped meanwhile (TASK-1334)', async () => {
    answerChange({ ...partnerCodeChangeFixture, company: { ...STOPPED_MINDRA, isActive: true } });
    server.use(
      http.post('*/partner-code-changes/:id/withdraw', () =>
        HttpResponse.json({ code: EApiErrorCode.CompanyInactive }, { status: 403 }),
      ),
    );
    renderAt('pcc-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Rút đề nghị' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Rút đề nghị' }));

    expect(await dialog.findByText(MINDRA_INACTIVE)).toBeInTheDocument();
    expect(screen.queryByText(WITHDRAWN)).not.toBeInTheDocument();
  });

  it.each([
    ['no request has the id', 404, EApiErrorCode.NotFound],
    ['the id is not one a request can have', 400, EApiErrorCode.BadRequest],
  ])('shows "not found" when %s', async (_case, status, code) => {
    server.use(
      http.get('*/partner-code-changes/:id', () => HttpResponse.json({ code }, { status })),
    );
    renderAt('nope');

    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
  });
});
