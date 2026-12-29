import {
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  EControlSettingKey,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeApprovalRequest,
  renderFin02App,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { IApprovalRequest } from '@finny/shared';

const ROUTE = '/system/ceo-approvals';
const WAITING = makeApprovalRequest();
const DECIDED = makeApprovalRequest({
  id: 'ar-0',
  targetLabel: 'TM-HL',
  targetId: 'cs-tm',
  status: EApprovalRequestStatus.Approved,
  requestedAt: '2027-01-04T09:20:00.000Z',
  decidedBy: { id: 'u-ceo', fullName: 'Nguyễn Văn Long' },
  decidedAt: '2027-01-04T10:00:00.000Z',
  rights: { canDecide: false, canWithdraw: false },
});

/** The backend of the screen: reads `db.rows`; the test answers the decisions it checks. */
const renderApprovals = (rows: IApprovalRequest[] = [WAITING, DECIDED]) => {
  const db = { rows };
  server.use(http.get('*/api/backend/approvals', () => HttpResponse.json(db.rows)));
  renderFin02App({ routes, route: ROUTE, actions: [], isApprovalParticipant: true });
  return db;
};

const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));

const openDetail = async (target: string): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('row', { name: new RegExp(target) }));
  return (await screen.findByRole('heading', { name: 'Chi tiết yêu cầu' })).closest('section, div')
    ?.parentElement as HTMLElement;
};

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

const UNEXPECTED = 'Đã có lỗi xảy ra. Vui lòng thử lại.';

describe('Quản trị › Xác nhận của Tổng giám đốc (FIN-21 UC 4.9)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('H32 lists the requests with their company, waiting first, and the tab of the bar', async () => {
    stubViewportWidth(1440);
    renderApprovals();

    const rows = await screen.findAllByRole('row');
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Thời điểm đề nghị',
      'Pháp nhân',
      'Loại thay đổi',
      'Bản ghi đích',
      'Người đề nghị',
      'Trạng thái',
    ]);
    expect(rows.slice(1).map((row) => within(row).getAllByRole('cell')[3]?.textContent)).toEqual([
      'Nguồn tiền VCB-HL',
      'Nguồn tiền TM-HL',
    ]);
    expect(within(rows[1] as HTMLElement).getByText('Hoàn Long')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xác nhận của Tổng giám đốc' })).toHaveAttribute(
      'href',
      ROUTE,
    );
  });

  it('E42 says so when there is no request', async () => {
    renderApprovals([]);

    expect(await screen.findByText('Chưa có yêu cầu xác nhận nào')).toBeInTheDocument();
  });

  it('H32 shows the detail of Bảng 4.9b with the reason, the files and "Mở bản ghi đích"', async () => {
    renderApprovals();
    await openDetail('VCB-HL');

    expect(screen.getByText('Mở tài khoản nhận tiền khách hàng')).toBeInTheDocument();
    expect(screen.getByText('Loại nguồn: Ngân hàng')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'quyet-dinh-mo-tk.pdf' })).toHaveAttribute(
      'href',
      '/api/backend/approvals/ar-1/files/f-1',
    );
    expect(screen.getByRole('link', { name: 'Mở bản ghi đích' })).toHaveAttribute(
      'href',
      '/catalogs/cash-sources?source=cs-vcb&linked=true',
    );
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Từ chối' })).toBeInTheDocument();
  });

  it('R53 a decided request has no button, and names who decided', async () => {
    renderApprovals();
    await openDetail('TM-HL');

    expect(screen.getByText(/Nguyễn Văn Long/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác nhận' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rút yêu cầu' })).not.toBeInTheDocument();
  });

  it('H40 asks twice, then for the password, then confirms', async () => {
    const db = renderApprovals();
    const passwords: (string | null)[] = [];
    server.use(
      http.post('*/api/backend/approvals/:id/approve', ({ request }) => {
        passwords.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
        const approved = { ...WAITING, status: EApprovalRequestStatus.Approved };
        db.rows = [approved, DECIDED];
        return HttpResponse.json(approved);
      }),
    );
    await openDetail('VCB-HL');
    await press('Xác nhận');
    const question = screen.getByRole('dialog', { name: 'Xác nhận thay đổi này?' });
    expect(question).toHaveTextContent('Thay đổi có hiệu lực ngay và không rút lại được');
    await press('Xác nhận', question);
    const password = await screen.findByRole('dialog', { name: /mật khẩu/i });
    // FIN-02 mục 2.3 dòng 13: the line names the deed.
    expect(password).toHaveTextContent(
      'Xác nhận thay đổi cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn',
    );
    await userEvent.type(within(password).getByLabelText(/Mật khẩu/), 'Secret123');
    await userEvent.click(within(password).getAllByRole('button').at(-1) as HTMLElement);

    expect(await screen.findByText('Đã xác nhận, thay đổi đã có hiệu lực')).toBeInTheDocument();
    expect(passwords).toHaveLength(1);
    expect(passwords[0]).not.toBeNull();
  });

  it.each([
    [
      'R51',
      EApiErrorCode.ApprovalRequesterInactive,
      'Không xác nhận được: tài khoản của người đề nghị đang bị khóa. Hãy từ chối yêu cầu',
    ],
    [
      'R110',
      EApiErrorCode.ApprovalRequesterTemporarilyLocked,
      'Không xác nhận được: tài khoản của người đề nghị đang bị khóa. Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý',
    ],
  ])('%s keeps both buttons and shows 6a in red: %s', async (_case, code, sentence) => {
    renderApprovals();
    server.use(http.post('*/api/backend/approvals/:id/approve', () => refuse(code)));
    await openDetail('VCB-HL');
    await press('Xác nhận');
    await press('Xác nhận', screen.getByRole('dialog', { name: 'Xác nhận thay đổi này?' }));
    const password = await screen.findByRole('dialog', { name: /mật khẩu/i });
    await userEvent.type(within(password).getByLabelText(/Mật khẩu/), 'Secret123');
    await userEvent.click(within(password).getAllByRole('button').at(-1) as HTMLElement);

    expect(await screen.findByText(sentence)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Từ chối' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeInTheDocument();
  });

  it('R21 says who lost "Mở lại" and where, for a reopening (FIN-02 4.4 Mở lại 4b)', async () => {
    const reopen = makeApprovalRequest({
      id: 'ar-p',
      kind: EApprovalRequestKind.PeriodReopen,
      targetType: EApprovalTargetType.AccountingPeriod,
      targetLabel: '12/2025',
      targetId: 'p-2025-12',
      changes: [{ field: 'status', before: 'LOCKED', after: 'OPEN' }],
    });
    renderApprovals([reopen]);
    server.use(
      http.post('*/api/backend/approvals/:id/approve', () =>
        refuse(EApiErrorCode.ApprovalRequesterLacksPermission, [
          'Trần Thị Hạnh',
          'CHIEF_ACCOUNTANT',
          'Hoàn Long',
        ]),
      ),
    );
    await openDetail('Kỳ 12/2025');
    await press('Xác nhận');
    await press('Xác nhận', screen.getByRole('dialog', { name: 'Xác nhận thay đổi này?' }));
    const password = await screen.findByRole('dialog', { name: /mật khẩu/i });
    await userEvent.type(within(password).getByLabelText(/Mật khẩu/), 'Secret123');
    await userEvent.click(within(password).getAllByRole('button').at(-1) as HTMLElement);

    expect(
      await screen.findByText(
        'Không xác nhận được: Kế toán trưởng không còn quyền Mở lại kỳ tại Hoàn Long. Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý',
      ),
    ).toBeInTheDocument();
  });

  it('US-03 R137 a refused rejection is no longer told of once the note is emptied', async () => {
    renderApprovals();
    server.use(
      http.post('*/api/backend/approvals/:id/reject', () => refuse(EApiErrorCode.BadRequest)),
    );
    await openDetail('VCB-HL');
    const note = screen.getByLabelText(/^Ý kiến/);
    await userEvent.type(note, 'Chưa đủ căn cứ');
    await press('Từ chối');
    expect(await screen.findByText(UNEXPECTED)).toBeInTheDocument();

    await userEvent.clear(note);
    await press('Từ chối');

    await waitFor(() => expect(screen.queryByText(UNEXPECTED)).not.toBeInTheDocument());
  });

  it('R50 a rejection needs a note (6b); H41 with one it is rejected', async () => {
    const db = renderApprovals();
    const notes: unknown[] = [];
    server.use(
      http.post('*/api/backend/approvals/:id/reject', async ({ request }) => {
        notes.push(await request.json());
        db.rows = [{ ...WAITING, status: EApprovalRequestStatus.Rejected }, DECIDED];
        return HttpResponse.json({ ...WAITING, status: EApprovalRequestStatus.Rejected });
      }),
    );
    await openDetail('VCB-HL');
    await press('Từ chối');
    expect(await screen.findByText('Chưa nhập Ý kiến. Hãy nhập Ý kiến')).toBeInTheDocument();
    expect(notes).toEqual([]);

    await userEvent.type(screen.getByLabelText(/Ý kiến/), 'Chưa có quyết định mở tài khoản');
    await press('Từ chối');

    expect(await screen.findByText('Đã từ chối thay đổi')).toBeInTheDocument();
    expect(notes).toEqual([{ note: 'Chưa có quyết định mở tài khoản' }]);
  });

  it('H36 the requester only withdraws, after the question of 4a', async () => {
    const mine = { ...WAITING, rights: { canDecide: false, canWithdraw: true } };
    const db = renderApprovals([mine]);
    server.use(
      http.post('*/api/backend/approvals/:id/withdraw', () => {
        db.rows = [{ ...mine, status: EApprovalRequestStatus.Withdrawn }];
        return HttpResponse.json({ ...mine, status: EApprovalRequestStatus.Withdrawn });
      }),
    );
    await openDetail('VCB-HL');
    expect(screen.queryByRole('button', { name: 'Xác nhận' })).not.toBeInTheDocument();
    await press('Rút yêu cầu');
    const question = screen.getByRole('dialog', { name: 'Rút yêu cầu này?' });
    expect(question).toHaveTextContent('Thay đổi sẽ không có hiệu lực');
    await press('Rút yêu cầu', question);

    expect(await screen.findByText('Đã rút yêu cầu')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Rút yêu cầu' })).not.toBeInTheDocument(),
    );
  });

  it('R54 a request of an inactive company has no button, only 6e', async () => {
    renderApprovals([{ ...WAITING, isCompanyInactive: true }]);
    await openDetail('VCB-HL');

    expect(
      screen.getByText(
        'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác nhận' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Từ chối' })).not.toBeInTheDocument();
  });

  describe('a request to change a control parameter (FIN-02 UC 4.7)', () => {
    const KEPT = 'Giá trị cũ vẫn giữ nguyên';
    const parameterRequest = (status: EApprovalRequestStatus): IApprovalRequest =>
      makeApprovalRequest({
        kind: EApprovalRequestKind.ControlSettingChange,
        targetType: EApprovalTargetType.ControlSetting,
        targetLabel: 'Hạn khóa kỳ',
        targetId: `c-1:${EControlSettingKey.PeriodLockDeadlineDay}`,
        changes: [{ field: EControlSettingKey.PeriodLockDeadlineDay, before: '20', after: '15' }],
        status,
        ...(status === EApprovalRequestStatus.Rejected && {
          decidedBy: { id: 'u-ceo', fullName: 'Nguyễn Văn Long' },
          decidedAt: '2027-01-05T04:00:00.000Z',
          decisionNote: 'Chưa cần đổi',
        }),
        rights: { canDecide: false, canWithdraw: false },
      });

    it('US-04 H96 "Mở bản ghi đích" opens "Lựa chọn chính sách", where the parameters are', async () => {
      renderApprovals([parameterRequest(EApprovalRequestStatus.Pending)]);
      await openDetail('Hạn khóa kỳ');

      expect(screen.getByRole('link', { name: 'Mở bản ghi đích' })).toHaveAttribute(
        'href',
        '/catalogs/accounting-policies?tab=choices',
      );
    });

    it('US-04 H97 a rejected one says the old value is kept, with the note (Tham số 4a)', async () => {
      renderApprovals([parameterRequest(EApprovalRequestStatus.Rejected)]);
      await openDetail('Hạn khóa kỳ');

      expect(screen.getByText(KEPT)).toBeInTheDocument();
      expect(screen.getByText('Chưa cần đổi')).toBeInTheDocument();
    });

    it.each([
      EApprovalRequestStatus.Pending,
      EApprovalRequestStatus.Approved,
      EApprovalRequestStatus.Withdrawn,
    ])('US-04 E80 one that is %s does not', async (status) => {
      renderApprovals([parameterRequest(status)]);
      await openDetail('Hạn khóa kỳ');

      expect(screen.queryByText(KEPT)).not.toBeInTheDocument();
    });

    it('US-04 E81 nor does a rejected request of another kind', async () => {
      renderApprovals([
        makeApprovalRequest({
          kind: EApprovalRequestKind.CashSourceDeactivate,
          status: EApprovalRequestStatus.Rejected,
          decisionNote: 'Còn dùng',
        }),
      ]);
      await openDetail('VCB-HL');

      expect(screen.getByText('Còn dùng')).toBeInTheDocument();
      expect(screen.queryByText(KEPT)).not.toBeInTheDocument();
    });
  });
});
