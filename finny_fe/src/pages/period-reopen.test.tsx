import {
  CONFIRM_PASSWORD_HEADER,
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  ELockStatus,
  EPeriodReopenOutcome,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  choosePeriodAction,
  focusAsOpened,
  makeApprovalRequest,
  makeFiscalYear,
  makeMonthlyPeriods,
  NO_PERIOD_RIGHTS,
  renderFiscalYearApp,
  sendEvidenceTwice,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type {
  IAccountingPeriodListItem,
  IAccountingPeriodRights,
  IPendingPeriodReopen,
  IPeriodReopenInput,
} from '@finny/shared';

const ROUTE = '/catalogs/fiscal-years/y-2025?status=all';
const REASON_REQUIRED = 'Chưa nhập Lý do. Hãy nhập Lý do';

/** 2025 from 07/2025, 07 locked last. */
const makePeriods = (
  rights: Partial<IAccountingPeriodRights> = { canReopen: true },
  pendingReopen: IPendingPeriodReopen | null = null,
): IAccountingPeriodListItem[] =>
  makeMonthlyPeriods(2025, 6).map((period) =>
    period.number === 7
      ? {
          ...period,
          status: ELockStatus.Locked,
          lockedByName: 'Trần Thị Hạnh',
          lockedAt: '2025-08-05T02:00:00.000Z',
          ledgerHash: 'a'.repeat(64),
          pendingReopen,
          rights: { ...NO_PERIOD_RIGHTS, ...rights },
        }
      : period,
  );

/** The password header of each reopening sent; `null` for none. */
const sentPasswords: (string | null)[] = [];

type TRefusal = { status: number; body: { code: string; mentions?: string[] } } | null;

const answerReopen = (
  db: { periods: IAccountingPeriodListItem[] | null },
  outcome: EPeriodReopenOutcome = EPeriodReopenOutcome.Reopened,
  refusal: TRefusal = null,
) => {
  const bodies: IPeriodReopenInput[] = [];
  sentPasswords.length = 0;
  server.use(
    http.post('*/api/backend/accounting-periods/:id/reopen', async ({ request, params }) => {
      bodies.push((await request.json()) as IPeriodReopenInput);
      sentPasswords.push(request.headers.get(CONFIRM_PASSWORD_HEADER));
      if (refusal) return HttpResponse.json(refusal.body, { status: refusal.status });
      const before = (db.periods ?? []).find(({ id }) => id === params.id);
      const period =
        outcome === EPeriodReopenOutcome.Reopened
          ? {
              ...before,
              status: ELockStatus.Open,
              lockedByName: null,
              lockedAt: null,
              ledgerHash: null,
            }
          : {
              ...before,
              pendingReopen: {
                requestId: 'r-1',
                requesterName: 'Trần Thị Hạnh',
                canWithdraw: true,
              },
              rights: NO_PERIOD_RIGHTS,
            };
      Object.assign(db, {
        periods: (db.periods ?? []).map((each) => (each.id === params.id ? period : each)),
      });
      return HttpResponse.json({ outcome, period });
    }),
  );
  return bodies;
};

const july = async () => {
  const rows = within(await screen.findByRole('table')).getAllByRole('row');
  return rows[7] as HTMLElement;
};

const renderReopen = (periods: IAccountingPeriodListItem[] = makePeriods(), route = ROUTE) =>
  renderFiscalYearApp({ routes, years: [makeFiscalYear()], route, periods });

/** The row of 07/2025, wherever the filter puts it. */
const julyRow = async () => (await screen.findByText('01/07/2025')).closest('tr') as HTMLElement;

const openReopen = async (refusal: TRefusal = null, route = ROUTE) => {
  const app = renderReopen(makePeriods(), route);
  const bodies = answerReopen(app.db, EPeriodReopenOutcome.Reopened, refusal);
  await choosePeriodAction(await julyRow(), 'Mở lại kỳ');
  const dialog = await screen.findByRole('dialog', { name: 'Mở lại kỳ' });
  return { ...app, bodies, dialog };
};

const PASSWORD_LINE = 'Mở lại kỳ cần nhập lại mật khẩu. Hãy nhập mật khẩu đang dùng của bạn';

/** FIN-02 mục 2.3 dòng 13: the password asked again before a reopening done at once. */
const typePassword = async (password = 'Secret123') => {
  const asked = await screen.findByRole('dialog', { name: /mật khẩu/i });
  expect(asked).toHaveTextContent(PASSWORD_LINE);
  await userEvent.type(within(asked).getByLabelText(/Mật khẩu/), password);
  await userEvent.click(within(asked).getAllByRole('button').at(-1) as HTMLElement);
};

const typeReason = async (dialog: HTMLElement, reason: string) => {
  await userEvent.type(within(dialog).getByLabelText('Lý do'), reason);
  await userEvent.click(within(dialog).getByRole('button', { name: 'Mở lại kỳ' }));
};

const typeReasonAndReopen = async (dialog: HTMLElement, reason = 'Sửa BT-2025-00012') => {
  await typeReason(dialog, reason);
  await typePassword();
};

describe('Mở lại kỳ (FIN-02 UC 4.4 luồng mở lại; Figma 743:101845)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('US-03 R137 a refusal is no longer told of once the reason is emptied', async () => {
    const { dialog } = await openReopen({
      status: 400,
      body: { code: EApiErrorCode.BadRequest },
    });
    const reopen = within(dialog).getByRole('button', { name: 'Mở lại kỳ' });
    const reason = within(dialog).getByLabelText(/^Lý do/);
    await userEvent.type(reason, 'Sửa hóa đơn');
    await userEvent.click(reopen);
    await typePassword();
    const refusal = await within(dialog).findByText(/Vui lòng thử lại|chưa mở lại/i);

    await userEvent.clear(reason);
    await userEvent.click(reopen);

    expect(await within(dialog).findByText(REASON_REQUIRED)).toBeInTheDocument();
    expect(refusal).not.toBeInTheDocument();
  });

  it('H11 opens the dialog with the period, the deed and the reason with its hint', async () => {
    const { dialog } = await openReopen();

    expect(
      within(dialog).getByText(
        'Mở lại kỳ 07/2025 của Hoàn Long? Kỳ sẽ về Đang mở và Tổng giám đốc được báo ngay',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Kỳ kế toán')).toHaveValue('07/2025');
    expect(within(dialog).getByLabelText('Thao tác')).toHaveValue('Mở lại kỳ');
    expect(within(dialog).getByLabelText('Lý do')).toHaveAttribute(
      'placeholder',
      'Nêu số bút toán cần sửa, không ghi số tiền.',
    );
  });

  it('H11 reopens, says so and selects the row', async () => {
    const { dialog, bodies } = await openReopen();

    await typeReasonAndReopen(dialog);

    expect(await screen.findByText('Đã mở lại kỳ 07/2025 của Hoàn Long')).toBeInTheDocument();
    expect(bodies).toEqual([{ reason: 'Sửa BT-2025-00012' }]);
    expect(screen.queryByRole('dialog', { name: 'Mở lại kỳ' })).not.toBeInTheDocument();
    await waitFor(async () => expect(await july()).toHaveAttribute('aria-selected', 'true'));
    expect(within(await july()).getByText('Đang mở')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Tất cả');
  });

  it('US-05 R44 a reason the backend finds too long is told by its own sentence', async () => {
    const { dialog } = await openReopen({
      status: 400,
      body: { code: EApiErrorCode.PeriodLockReasonTooLong },
    });

    await typeReasonAndReopen(dialog);

    expect(await screen.findByText('Lý do tối đa 1.000 ký tự. Hãy rút gọn')).toBeInTheDocument();
  });

  it('US-05 R43 a company gone inactive meanwhile is named (MSG-CHUNG-08)', async () => {
    const { dialog } = await openReopen({
      status: 403,
      body: { code: EApiErrorCode.CompanyInactive },
    });

    await typeReasonAndReopen(dialog);

    expect(
      await screen.findByText(
        'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
      ),
    ).toBeInTheDocument();
  });

  it('H11 under "Đã khóa", switches the filter to "Đang mở" so the period reopened stays in view', async () => {
    const { dialog } = await openReopen(null, '/catalogs/fiscal-years/y-2025?status=LOCKED');

    await typeReasonAndReopen(dialog);

    await screen.findByText('Đã mở lại kỳ 07/2025 của Hoàn Long');
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Đang mở'),
    );
    await waitFor(async () => expect(await julyRow()).toHaveAttribute('aria-selected', 'true'));
  });

  it('H11 asks the password again first and sends it (FIN-02 mục 2.3 dòng 13)', async () => {
    const { dialog, bodies } = await openReopen();

    await typeReason(dialog, 'Sửa BT-2025-00012');
    expect(bodies).toEqual([]);
    await typePassword();

    await screen.findByText('Đã mở lại kỳ 07/2025 của Hoàn Long');
    expect(sentPasswords).toHaveLength(1);
    expect(sentPasswords[0]).not.toBeNull();
  });

  it('a wrong password reopens nothing and says so in the password dialog', async () => {
    const { dialog } = await openReopen({
      status: 403,
      body: { code: EApiErrorCode.PasswordConfirmationWrong },
    });

    await typeReasonAndReopen(dialog);

    const asked = screen.getByRole('dialog', { name: /mật khẩu/i });
    expect(
      await within(asked).findByText('Mật khẩu không đúng. Hãy nhập lại mật khẩu của bạn'),
    ).toBeInTheDocument();
  });

  it('R18 an empty reason reopens nothing and says 3a', async () => {
    const { dialog, bodies } = await openReopen();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Mở lại kỳ' }));

    expect(await within(dialog).findByText(REASON_REQUIRED)).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('R19 a reason of spaces only is no reason', async () => {
    const { dialog, bodies } = await openReopen();

    await typeReason(dialog, '   ');

    expect(await within(dialog).findByText(REASON_REQUIRED)).toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it.each([
    [
      'R12 1a',
      { status: 403, body: { code: EApiErrorCode.Forbidden } },
      'Bạn không có quyền mở lại kỳ tại Hoàn Long. Hãy liên hệ quản trị viên',
    ],
    [
      'E04 1c',
      { status: 409, body: { code: EApiErrorCode.PeriodNotLocked, mentions: ['2025-07'] } },
      'Kỳ 07/2025 đang mở. Hãy tải lại trang',
    ],
    [
      'R14 1b',
      { status: 409, body: { code: EApiErrorCode.PeriodReopenPending, mentions: ['2025-07'] } },
      'Kỳ 07/2025 đã có đề nghị mở lại đang chờ Tổng giám đốc xác nhận',
    ],
    [
      'R16 2a',
      { status: 409, body: { code: EApiErrorCode.PeriodNotLastLocked, mentions: ['2025-08'] } },
      'Chỉ mở lại được kỳ đã khóa sau cùng. Hãy mở lại kỳ 08/2025 trước',
    ],
    [
      'R17 2b',
      {
        status: 409,
        body: { code: EApiErrorCode.PeriodPreLocked, mentions: ['2025-06', '2025-07'] },
      },
      'Kỳ 06/2025 nằm trước kỳ đầu tiên dùng Finny nên không mở lại được. Hãy chọn kỳ từ 07/2025 trở đi',
    ],
  ])(
    '%s closes the dialog and says why in "Chưa mở lại được kỳ …" (Figma 1475:267726)',
    async (_name, refusal, sentence) => {
      const { dialog } = await openReopen(refusal);

      await typeReasonAndReopen(dialog);

      const blocked = await screen.findByRole('dialog', { name: 'Chưa mở lại được kỳ 07/2025' });
      expect(within(blocked).getByText(sentence)).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'Mở lại kỳ' })).not.toBeInTheDocument();
      await userEvent.click(within(blocked).getByRole('button', { name: 'Đóng' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it('R26 a failure mid-way closes the dialog and says nothing changed on the page', async () => {
    const { dialog } = await openReopen({ status: 500, body: { code: EApiErrorCode.Internal } });

    await typeReasonAndReopen(dialog);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mở lại kỳ không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    );
    expect(screen.queryByRole('dialog', { name: 'Mở lại kỳ' })).not.toBeInTheDocument();
  });

  describe('a year with its statements issued, opened by whoever is not CEO (4a)', () => {
    const openSend = async () => {
      const app = renderReopen(makePeriods({ canReopen: true, reopenNeedsApproval: true }));
      const bodies = answerReopen(app.db, EPeriodReopenOutcome.Requested);
      await choosePeriodAction(await july(), 'Mở lại kỳ');
      const dialog = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      return { ...app, bodies, dialog };
    };

    it('H19, H40 opens the send dialog with the note of 4a, not "Mở lại kỳ"', async () => {
      const { dialog } = await openSend();

      expect(within(dialog).getByText('Mở lại kỳ 07/2025 của Hoàn Long')).toBeInTheDocument();
      expect(
        within(dialog).getByText(
          'Kỳ vẫn Đã khóa cho tới khi Tổng giám đốc xác nhận. Hãy nêu sai sót cần điều chỉnh và lý do phải nộp lại báo cáo tài chính, không ghi số tiền',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: 'Mở lại kỳ' })).not.toBeInTheDocument();
    });

    it('H19 sends the request, says so and shows the label beside the status', async () => {
      const { dialog, bodies } = await openSend();

      await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Nộp lại báo cáo năm 2025');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi' }));

      expect(
        await screen.findByText('Đã gửi Tổng giám đốc xác nhận mở lại kỳ 07/2025 của Hoàn Long'),
      ).toBeInTheDocument();
      // Figma 752:25597: the toast repeats the reason sent.
      expect(screen.getByText('Lý do: Nộp lại báo cáo năm 2025')).toBeInTheDocument();
      expect(bodies).toEqual([{ reason: 'Nộp lại báo cáo năm 2025', evidenceFileIds: [] }]);
      // 4a: a request to the CEO asks no password.
      expect(sentPasswords).toEqual([null]);
      expect(
        await within(await july()).findByText('Đang chờ Tổng giám đốc xác nhận mở lại'),
      ).toBeInTheDocument();
    });

    it.each([
      [
        'the first one had arrived',
        () =>
          HttpResponse.json(
            { code: EApiErrorCode.PeriodReopenPending, mentions: ['2025-07'] },
            { status: 409 },
          ),
        'Kỳ 07/2025 đã có đề nghị mở lại đang chờ Tổng giám đốc xác nhận',
      ],
      ['it had not', () => HttpResponse.json({ message: 'no answer' }, { status: 504 }), null],
    ])(
      'X1 "Gửi" again after no answer, %s: one file, named the same',
      async (_how, second, said) => {
        await openSend();
        const { bodies, countUploads } = await sendEvidenceTwice(
          ['post', '/accounting-periods/:id/reopen'],
          second,
        );

        expect(bodies).toEqual([
          { reason: 'Sửa sai sót', evidenceFileIds: ['f-1'] },
          { reason: 'Sửa sai sót', evidenceFileIds: ['f-1'] },
        ]);
        expect(countUploads()).toBe(1);
        if (said) expect(await screen.findByText(said)).toBeInTheDocument();
      },
    );

    it('R20 an empty reason sends nothing', async () => {
      const { dialog, bodies } = await openSend();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi' }));

      expect(
        await within(dialog).findByText('Chưa nhập Lý do. Hãy nhập Lý do'),
      ).toBeInTheDocument();
      expect(bodies).toEqual([]);
    });
  });

  it('H22 the requester withdraws the request after a question, and is told so', async () => {
    const app = renderReopen(
      makePeriods({}, { requestId: 'r-1', requesterName: 'Trần Thị Hạnh', canWithdraw: true }),
    );
    const withdrawn: string[] = [];
    server.use(
      http.post('*/api/backend/approvals/:id/withdraw', ({ params }) => {
        withdrawn.push(String(params.id));
        Object.assign(app.db, { periods: makePeriods({}) });
        return HttpResponse.json(
          makeApprovalRequest({
            id: 'r-1',
            kind: EApprovalRequestKind.PeriodReopen,
            targetType: EApprovalTargetType.AccountingPeriod,
            status: EApprovalRequestStatus.Withdrawn,
          }),
        );
      }),
    );

    await choosePeriodAction(await july(), 'Rút đề nghị');
    const question = await screen.findByRole('dialog', { name: 'Rút đề nghị mở lại kỳ 07/2025?' });
    expect(within(question).getByText('Kỳ 07/2025 vẫn Đã khóa.')).toBeInTheDocument();
    await userEvent.click(within(question).getByRole('button', { name: 'Rút đề nghị' }));

    expect(
      await screen.findByText('Đã rút đề nghị mở lại kỳ 07/2025 của Hoàn Long'),
    ).toBeInTheDocument();
    expect(withdrawn).toEqual(['r-1']);
    await waitFor(() =>
      expect(screen.queryByText('Đang chờ Tổng giám đốc xác nhận mở lại')).not.toBeInTheDocument(),
    );
  });

  describe('only the button goes on (US-05; mục 2.3 dòng 8)', () => {
    const passwordDialog = () => screen.queryByRole('dialog', { name: /mật khẩu/i });
    const reopenDialog = () => screen.queryByRole('dialog', { name: 'Mở lại kỳ' });
    const pressReopen = async (dialog: HTMLElement) =>
      userEvent.click(within(dialog).getByRole('button', { name: 'Mở lại kỳ' }));

    it('US-05 H48 Enter in a read-only field asks no password; the button does', async () => {
      const { dialog, bodies } = await openReopen();
      expect(focusAsOpened(dialog)).toBe(within(dialog).getByLabelText('Kỳ kế toán'));
      const box = within(dialog).getByLabelText('Lý do');
      await userEvent.type(box, 'Sửa BT-2025-00012');

      await userEvent.click(within(dialog).getByLabelText('Thao tác'));
      await userEvent.keyboard('{Enter}');
      // Something else done meanwhile: what Enter had started would show by now.
      await userEvent.type(box, ' và 00013');
      expect(passwordDialog()).not.toBeInTheDocument();
      expect(dialog).toBeInTheDocument();
      await pressReopen(dialog);

      expect(await screen.findByRole('dialog', { name: /mật khẩu/i })).toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('US-05 E45 Enter in "Lý do" starts a new line', async () => {
      const { dialog, bodies } = await openReopen();
      const box = within(dialog).getByLabelText('Lý do');

      await userEvent.type(box, 'Dòng một{Enter}Dòng hai');

      expect(box).toHaveValue('Dòng một\nDòng hai');
      expect(passwordDialog()).not.toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('US-05 E46 the button with no reason says 3a and asks no password', async () => {
      const { dialog, bodies } = await openReopen();

      await pressReopen(dialog);

      expect(await within(dialog).findByText(REASON_REQUIRED)).toBeInTheDocument();
      expect(passwordDialog()).not.toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('US-05 E47 Esc closes, and so does "Không" when it is opened again; nothing is sent', async () => {
      const { dialog, bodies } = await openReopen();
      focusAsOpened(dialog);

      await userEvent.keyboard('{Escape}');
      expect(reopenDialog()).not.toBeInTheDocument();

      await choosePeriodAction(await julyRow(), 'Mở lại kỳ');
      const again = await screen.findByRole('dialog', { name: 'Mở lại kỳ' });
      await userEvent.click(within(again).getByRole('button', { name: 'Không' }));
      expect(reopenDialog()).not.toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('US-05 R41 Enter in the password dialog still sends the reopening (FIN-01)', async () => {
      const { dialog, bodies } = await openReopen();
      await typeReason(dialog, 'Sửa BT-2025-00012');
      const asked = await screen.findByRole('dialog', { name: /mật khẩu/i });

      await userEvent.type(within(asked).getByLabelText(/Mật khẩu/), 'Secret123{Enter}');

      expect(await screen.findByText('Đã mở lại kỳ 07/2025 của Hoàn Long')).toBeInTheDocument();
      expect(bodies).toEqual([{ reason: 'Sửa BT-2025-00012' }]);
    });
  });
});
