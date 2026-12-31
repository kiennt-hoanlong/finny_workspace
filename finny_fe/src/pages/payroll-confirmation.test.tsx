import { CONFIRM_PASSWORD_HEADER, EApiErrorCode, EPayrollRequestKind } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  payrollApprovalFixture,
  pendingApprovalFixture,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { IPayrollApproval } from '@finny/shared';

const API = '*/api/backend/payroll-requests';
const TITLE = 'Xác nhận đề nghị đổi tài khoản nhận lương';
const CONFIRMED = 'Đã xác nhận đề nghị đổi tài khoản nhận lương của NV012';
const NO_LONGER_CONFIRMER = 'Bạn không còn là người xác nhận của đề nghị này. Hãy tải lại trang';
const HOLDER_DIFFERS = 'Lưu ý: tên chủ tài khoản khác họ tên nhân viên trên hồ sơ';

const proposed = {
  bank: { id: 'bank-tcb', code: 'TCB', name: 'Techcombank' },
  accountNo: '1903456789012',
  holder: 'DANG THU TRANG',
};

const refuse = (status: number, code: EApiErrorCode) =>
  HttpResponse.json({ code, message: code }, { status });

const noContent = () => new HttpResponse(null, { status: 204 });

/** Serves the list and the dialog, and records what each decision receives. */
const serve = (
  approval: Partial<IPayrollApproval> = {},
  answers: { check?: () => Response; approve?: () => Response; reject?: () => Response } = {},
) => {
  const calls = { checks: 0, approvals: [] as (string | null)[], rejections: [] as unknown[] };
  server.use(
    http.get(`${API}/pending-for-me`, () => HttpResponse.json([pendingApprovalFixture])),
    http.get(`${API}/:id`, () => HttpResponse.json({ ...payrollApprovalFixture, ...approval })),
    http.post(`${API}/:id/approve/checks`, () => {
      calls.checks += 1;
      return answers.check?.() ?? noContent();
    }),
    http.post(`${API}/:id/approve`, ({ request }) => {
      calls.approvals.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
      return answers.approve?.() ?? noContent();
    }),
    http.post(`${API}/:id/reject`, async ({ request }) => {
      calls.rejections.push(await request.json());
      return answers.reject?.() ?? noContent();
    }),
  );
  return calls;
};

const openDialog = async (shownNumber = proposed.accountNo) => {
  window.history.replaceState(null, '', '/system/payroll-approvals');
  stubViewportWidth(1440);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: ['/system/payroll-approvals'] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  await userEvent.click(await screen.findByRole('button', { name: 'NV012 Đặng Thu Trang' }));
  const dialog = within(await screen.findByRole('dialog', { name: TITLE }));
  await dialog.findByText(shownNumber);
  return dialog;
};

const passwordDialog = () => screen.queryByRole('dialog', { name: 'Xác nhận bằng mật khẩu' });

const typePassword = async (password: string) => {
  const asking = within(await screen.findByRole('dialog', { name: 'Xác nhận bằng mật khẩu' }));
  await userEvent.type(asking.getByLabelText('Mật khẩu hiện tại'), password);
  await userEvent.click(asking.getByRole('button', { name: 'Xác nhận' }));
  return asking;
};

describe('the confirmation dialog of a payroll account request (UC 4.8, confirming 1 to 4)', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('is called "Xác nhận", shows both accounts and opens the bank document (H64)', async () => {
    serve();
    const opened: string[] = [];
    server.use(
      http.get<{ id: string }>(`${API}/:id/document`, ({ params }) => {
        opened.push(params.id);
        return new HttpResponse(new Uint8Array([37, 80, 68, 70]));
      }),
    );
    const tab = { location: { assign: vi.fn() }, close: vi.fn() };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const dialog = await openDialog();

    expect(dialog.getByText('*********6543')).toBeVisible();
    expect(dialog.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Mở',
      'Không',
      'Từ chối',
      'Xác nhận',
    ]);
    await userEvent.click(dialog.getByRole('button', { name: 'Mở Giay-xac-nhan-TK.pdf' }));

    await waitFor(() => expect(tab.location.assign).toHaveBeenCalledTimes(1));
    expect(opened).toEqual(['req-1']);
  });

  it('marks a request without its bank document "Thiếu tệp", with nothing to open, still to confirm (TASK-1489, H133)', async () => {
    serve({ documentName: '', isMissingFile: true });
    const dialog = await openDialog();

    expect(dialog.getByText('Thiếu tệp')).toBeVisible();
    expect(dialog.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Không',
      'Từ chối',
      'Xác nhận',
    ]);
  });

  it('checks first, then asks for the password once and confirms (H64)', async () => {
    const calls = serve();
    const dialog = await openDialog();

    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
    await typePassword('Passw0rd!');

    expect(await screen.findByText(CONFIRMED)).toBeInTheDocument();
    expect(calls).toEqual({ checks: 1, approvals: ['Passw0rd!'], rejections: [] });
    expect(screen.queryByRole('dialog', { name: TITLE })).toBeNull();
  });

  it('rejects with the reason typed, which the employee will read (H65)', async () => {
    const calls = serve();
    const dialog = await openDialog();

    expect(dialog.getByText('Lý do này hiện cho nhân viên ở trang Hồ sơ của tôi')).toBeVisible();
    await userEvent.type(dialog.getByLabelText('Lý do'), 'Sai tên chủ tài khoản');
    await userEvent.click(dialog.getByRole('button', { name: 'Từ chối' }));

    expect(
      await screen.findByText('Đã từ chối đề nghị đổi tài khoản nhận lương của NV012'),
    ).toBeInTheDocument();
    expect(calls.rejections).toEqual([{ reason: 'Sai tên chủ tài khoản' }]);
  });

  it('says so when a paste into the reason is cut (US-10 H07, TASK-1571)', async () => {
    serve();
    const dialog = await openDialog();
    const box = dialog.getByLabelText('Lý do');
    await userEvent.click(box);
    await userEvent.paste('a'.repeat(1001));

    expect(box).toHaveValue('a'.repeat(1000));
    expect(
      await dialog.findByText('Lý do tối đa 1000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it.each(['', '   '])('wants a reason to reject, "%s" is none (R56, D3a)', async (reason) => {
    const calls = serve();
    const dialog = await openDialog();

    if (reason) await userEvent.type(dialog.getByLabelText('Lý do'), reason);
    await userEvent.click(dialog.getByRole('button', { name: 'Từ chối' }));

    expect(await dialog.findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeVisible();
    expect(dialog.getByLabelText('Lý do')).toBeInvalid();
    expect(calls.rejections).toEqual([]);
  });

  it.each([
    [
      EApiErrorCode.PayrollRequestClosed,
      'Đề nghị không còn chờ xác nhận. Hãy tải lại trang để xem kết quả',
    ],
    [EApiErrorCode.PayrollConfirmerNoLongerValid, NO_LONGER_CONFIRMER],
    [
      EApiErrorCode.CompanyInactive,
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
    [
      EApiErrorCode.PayrollOwnerLocked,
      'Chủ hồ sơ đã nghỉ việc hoặc đã bị khóa tài khoản. Hãy từ chối đề nghị này',
    ],
  ])(
    'says why "Xác nhận" changes nothing (%s), the password not asked (R58, R61, E61, E60)',
    async (code, sentence) => {
      const calls = serve({}, { check: () => refuse(409, code) });
      const dialog = await openDialog();

      await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));

      expect(await dialog.findByText(sentence)).toBeVisible();
      expect(passwordDialog()).toBeNull();
      expect(calls.approvals).toEqual([]);
    },
  );

  it('says the same when "Từ chối" comes from someone who no longer confirms (R61, D3f)', async () => {
    serve({}, { reject: () => refuse(409, EApiErrorCode.PayrollConfirmerNoLongerValid) });
    const dialog = await openDialog();

    await userEvent.type(dialog.getByLabelText('Lý do'), 'Sai tên');
    await userEvent.click(dialog.getByRole('button', { name: 'Từ chối' }));

    expect(await dialog.findByText(NO_LONGER_CONFIRMER)).toBeVisible();
  });

  it('offers only "Từ chối" when the account of the owner is locked (E60, D3g)', async () => {
    const calls = serve({ isOwnerLocked: true });
    const dialog = await openDialog();

    expect(
      dialog.getByText('Chủ hồ sơ đã nghỉ việc hoặc đã bị khóa tài khoản. Hãy từ chối đề nghị này'),
    ).toBeVisible();
    expect(dialog.queryByRole('button', { name: 'Xác nhận' })).toBeNull();
    await userEvent.type(dialog.getByLabelText('Lý do'), 'Tài khoản đã khóa');
    await userEvent.click(dialog.getByRole('button', { name: 'Từ chối' }));

    await waitFor(() => expect(calls.rejections).toHaveLength(1));
  });

  it('keeps asking when the password is wrong (R59, D3d)', async () => {
    serve({}, { approve: () => refuse(403, EApiErrorCode.PasswordConfirmationWrong) });
    const dialog = await openDialog();

    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
    const asking = await typePassword('Sai1');

    expect(
      await asking.findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
    ).toBeVisible();
    expect(screen.queryByText(CONFIRMED)).toBeNull();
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
  ])('%s, where the password is asked for (R20 of TASK-1350)', async (_case, body, text) => {
    serve({}, { approve: () => HttpResponse.json(body, { status: 429 }) });
    const dialog = await openDialog();

    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
    const asking = await typePassword('Sai1');

    expect(await asking.findByText(text)).toBeVisible();
    expect(screen.queryByText(CONFIRMED)).toBeNull();
  });

  it('says the account in use changed since the request, once the password was right (R60, D3e)', async () => {
    serve({}, { approve: () => refuse(409, EApiErrorCode.PayrollAccountChangedSinceRequest) });
    const dialog = await openDialog();

    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
    await typePassword('Passw0rd!');

    expect(
      await dialog.findByText(
        'Tài khoản nhận lương của hồ sơ đã đổi sau khi đề nghị được gửi. Hãy từ chối đề nghị này và nhờ người gửi gửi lại',
      ),
    ).toBeVisible();
    expect(passwordDialog()).toBeNull();
  });

  it('drops what "Xác nhận" was told once "Từ chối" is pressed: the sentence is about the last attempt', async () => {
    serve(
      {},
      {
        approve: () => refuse(409, EApiErrorCode.PayrollAccountChangedSinceRequest),
        reject: () => refuse(409, EApiErrorCode.PayrollRequestClosed),
      },
    );
    const dialog = await openDialog();
    const changed = /Tài khoản nhận lương của hồ sơ đã đổi sau khi đề nghị được gửi/;
    await userEvent.click(dialog.getByRole('button', { name: 'Xác nhận' }));
    await typePassword('Passw0rd!');
    expect(await dialog.findByText(changed)).toBeVisible();

    // No reason yet: nothing is sent, and the sentence of "Xác nhận" does not stay.
    await userEvent.click(dialog.getByRole('button', { name: 'Từ chối' }));
    expect(dialog.queryByText(changed)).toBeNull();

    await userEvent.type(dialog.getByLabelText('Lý do'), 'Sai tên chủ tài khoản');
    await userEvent.click(dialog.getByRole('button', { name: 'Từ chối' }));
    expect(
      await dialog.findByText('Đề nghị không còn chờ xác nhận. Hãy tải lại trang để xem kết quả'),
    ).toBeVisible();
    expect(dialog.queryByText(changed)).toBeNull();
  });

  it('names the record and the company that already use the new number (QT-44.7b a)', async () => {
    serve({ inUseBy: { code: 'NV004', companyName: 'Mindra' } });
    const dialog = await openDialog();

    expect(
      dialog.getByText('Lưu ý: số tài khoản mới đang là tài khoản nhận lương của NV004 tại Mindra'),
    ).toBeVisible();
  });

  it.each([
    ['another person', 'NGUYEN VAN KHAC'],
    ['one name less', 'DANG TRANG'],
  ])(
    'notes a holder whose name is not the one of the record, %s, and still confirms (TASK-1496)',
    async (_, holder) => {
      serve({ proposed: { ...proposed, holder } });
      const dialog = await openDialog();

      expect(dialog.getByText(HOLDER_DIFFERS)).toBeVisible();
      expect(dialog.getByRole('button', { name: 'Xác nhận' })).toBeEnabled();
    },
  );

  it.each(['DANG THU TRANG', '  đặng  thu trang ', 'Đặng Thu Trang'.normalize('NFD')])(
    'takes "%s" for the name of the record: accents, capitals and extra spaces do not count (TASK-1496)',
    async (holder) => {
      serve({ proposed: { ...proposed, holder } });
      const dialog = await openDialog();

      expect(dialog.queryByText(HOLDER_DIFFERS)).not.toBeInTheDocument();
    },
  );

  it('says when the account linked to the record last changed, on one line (TASK-1498)', async () => {
    serve({ linkChangedAt: '2026-12-29T04:27:00.000Z' });
    const dialog = await openDialog();

    expect(dialog.getAllByText(/tài khoản người dùng nối/).map((line) => line.textContent)).toEqual(
      ['Lưu ý: hồ sơ này vừa đổi tài khoản người dùng nối lúc 11:27 29/12/2026'],
    );
    expect(dialog.getByRole('button', { name: 'Xác nhận' })).toBeEnabled();
  });

  it("says when an administrator last changed the sender's email, and still lets it through (TASK-1532)", async () => {
    serve({ senderEmailChangedAt: '2026-12-30T04:46:00.000Z' });
    const dialog = await openDialog();

    expect(
      dialog.getByText(
        'Lưu ý: tài khoản của nhân viên vừa được quản trị viên đổi email lúc 11:46 30/12/2026',
      ),
    ).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Xác nhận' })).toBeEnabled();
  });

  it('has no note on the holder nor on the link when there is nothing to say (TASK-1496, TASK-1498)', async () => {
    serve({ proposed: { ...proposed, holder: 'DANG THU TRANG' } });
    const dialog = await openDialog();

    expect(dialog.queryByText(/^Lưu ý:/)).not.toBeInTheDocument();
  });

  it('notes the link but no holder on a request to remove the account (TASK-1496, TASK-1498)', async () => {
    serve({
      kind: EPayrollRequestKind.Remove,
      proposed: null,
      linkChangedAt: '2026-12-29T04:27:00.000Z',
    });
    const dialog = await openDialog('*********6543');

    expect(dialog.getAllByText(/^Lưu ý:/).map((line) => line.textContent)).toEqual([
      'Lưu ý: hồ sơ này vừa đổi tài khoản người dùng nối lúc 11:27 29/12/2026',
    ]);
  });
});
