import {
  EApiErrorCode,
  EControlSettingKey,
  EPermissionAction,
  ERegulationTopic,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  makeApprovalRequest,
  makeFiscalYear,
  mindraFixture,
  renderFin02App,
  sendEvidenceTwice,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type {
  IAccountingPolicyYear,
  IControlSetting,
  IControlSettings,
  IWorkingCompany,
} from '@finny/shared';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const ALL = [View, Create, Update, Delete, ChangePolicy];
const REGULATIONS = '/catalogs/accounting-policies';
const CHOICES = `${REGULATIONS}?tab=choices`;
const INACTIVE = { ...mindraFixture, isActive: false };

const LOCK_DAY = 'Hạn khóa kỳ, ngày của tháng sau';
const ISSUE_DAYS = 'Hạn điền ngày phát hành';
const REMINDER = 'Số ngày nhắc lại';
const MONTHS = 'Số tháng phân bổ công cụ dụng cụ tối đa';

/** MSG-CHUNG-20, 21 of "Lý do" (2.3 dòng 9). */
const REASON_CUT = 'Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại';
const REASON_TOO_LONG = 'Lý do tối đa 1.000 ký tự. Hãy rút gọn';
const PENDING_TIP = /đang chờ Tổng giám đốc xác nhận/i;

const waitingLockDay = (canWithdraw: boolean): IControlSetting => ({
  key: EControlSettingKey.PeriodLockDeadlineDay,
  value: 20,
  pending: { requestId: 'r-1', value: 15, canWithdraw },
  updatedAt: null,
});

const makeSettings = (overrides: Partial<IControlSettings> = {}): IControlSettings => ({
  parameters: [
    { key: EControlSettingKey.PeriodLockDeadlineDay, value: 20, pending: null, updatedAt: null },
    { key: EControlSettingKey.FsIssueDeadlineDays, value: 90, pending: null, updatedAt: null },
  ],
  ceoOptions: [
    {
      key: EControlSettingKey.CeoConfirmsThresholdChange,
      value: 1,
      pending: null,
      updatedAt: null,
    },
    { key: EControlSettingKey.ReminderIntervalDays, value: 5, pending: null, updatedAt: null },
  ],
  requiresCeoConfirmation: true,
  canEditCeoOptions: false,
  ...overrides,
});

const makeWaiting = (canWithdraw: boolean): IControlSettings => {
  const settings = makeSettings();
  return {
    ...settings,
    parameters: [waitingLockDay(canWithdraw), ...settings.parameters.slice(1)],
  };
};

const makeYear = (isApplied: boolean): IAccountingPolicyYear => ({
  fiscalYearId: 'fy-2027',
  year: 2027,
  isApplied,
  choices: POLICY_DEFINITIONS.map((definition) => ({
    key: definition.key,
    value: definition.lawValue,
    legalBasis: definition.legalBasis,
    regulation: null,
    reason: null,
    isFixed: definition.isFixed,
    isLocked: false,
    isAtLaw: isPolicyValueAtLaw(definition.key, definition.lawValue),
    updatedAt: isApplied ? '2027-01-12T03:05:00.000Z' : null,
  })),
});

interface IOpenOptions {
  route?: string;
  settings?: IControlSettings;
  year?: IAccountingPolicyYear;
  actions?: EPermissionAction[];
  company?: IWorkingCompany;
}

/** The screen over a backend whose settings the test changes. */
const open = ({
  route = CHOICES,
  settings = makeSettings(),
  year = makeYear(true),
  actions = ALL,
  company = hoanLongFixture,
}: IOpenOptions = {}) => {
  const db = { settings };
  server.use(
    http.get('*/api/backend/accounting-regulations', () =>
      HttpResponse.json([
        {
          id: 'qc-1',
          documentNo: '01/2027/QC-HL',
          issuedOn: '2027-01-02',
          appliesFrom: '2027-01-02',
          topic: ERegulationTopic.Account,
          content: 'Mở tài khoản chi tiết 64171',
          signedFile: null,
          isMissingFile: true,
          isReferenced: false,
          isReferencedByPolicy: false,
          unlockedAccountCodes: [],
          updatedAt: '2027-01-12T03:05:00.000Z',
        },
      ]),
    ),
    http.get('*/api/backend/accounting-regulations/options', () =>
      HttpResponse.json([
        { id: 'qc-1', documentNo: '01/2027/QC-HL', topic: 'OTHER', isMissingFile: false },
      ]),
    ),
    http.get('*/api/backend/fiscal-years', () =>
      HttpResponse.json([makeFiscalYear({ id: 'fy-2027', year: 2027 })]),
    ),
    http.get('*/api/backend/accounting-policies/:id', () => HttpResponse.json(year)),
    http.get('*/api/backend/control-settings', () => HttpResponse.json(db.settings)),
  );
  renderFin02App({ routes, route, actions, company });
  return db;
};

const rowOf = async (name: string) =>
  screen.findByRole('row', { name: new RegExp(`^${name}`), hidden: true });

const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));

const openDialog = async (rowName: string): Promise<HTMLElement> => {
  await press('Sửa', await rowOf(rowName));
  return screen.findByRole('dialog');
};

const retype = async (dialog: HTMLElement, label: string, text: string) => {
  const input = within(dialog).getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, text);
};

const buttonsOf = (row: HTMLElement) =>
  within(row)
    .queryAllByRole('button')
    .map((button) => button.textContent);

describe('Chính sách kế toán, tham số và lựa chọn của Tổng giám đốc (US-04)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  describe('"Rút đề nghị" (QT-83 c)', () => {
    const answerWithdraw = (answer: () => Response) =>
      server.use(http.post('*/api/backend/approvals/:id/withdraw', answer));
    const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
      HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

    it('H90 withdraws: says so, and the parameter can be edited again', async () => {
      const db = open({ settings: makeWaiting(true) });
      answerWithdraw(() => {
        db.settings = makeSettings();
        return HttpResponse.json(makeApprovalRequest({ id: 'r-1' }));
      });

      await press('Rút đề nghị', await rowOf(LOCK_DAY));

      expect(await screen.findByText('Đã rút đề nghị đổi Hạn khóa kỳ')).toBeInTheDocument();
      await waitFor(async () =>
        expect(within(await rowOf(LOCK_DAY)).getByRole('button', { name: 'Sửa' })).toBeEnabled(),
      );
    });

    it('R81 a request the CEO decided first says so, and the row is read again', async () => {
      const db = open({ settings: makeWaiting(true) });
      answerWithdraw(() => {
        db.settings = makeSettings();
        return refuse(EApiErrorCode.ApprovalWithdrawDecided);
      });

      await press('Rút đề nghị', await rowOf(LOCK_DAY));

      expect(
        await screen.findByText(
          'Đề nghị đã được Tổng giám đốc quyết nên không rút được. Hãy xem kết quả ở Quản trị › Xác nhận của Tổng giám đốc',
        ),
      ).toBeInTheDocument();
      await waitFor(async () => expect(buttonsOf(await rowOf(LOCK_DAY))).toEqual(['Sửa']));
    });

    it.each([
      [
        'withdrawn in another tab',
        () => refuse(EApiErrorCode.ApprovalAlreadyHandled),
        'Việc này vừa được người khác làm. Hãy tải lại trang',
      ],
      [
        'of a company made inactive meanwhile',
        () => refuse(EApiErrorCode.ApprovalCompanyInactive, ['Hoàn Long']),
        'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
      ],
      [
        'whose connection is lost',
        () => HttpResponse.error(),
        /^Không kết nối được tới (máy chủ|Finny)/,
      ],
    ])('R83 a request %s is told, never silent', async (_case, answer, sentence) => {
      const db = open({ settings: makeWaiting(true) });
      answerWithdraw(() => {
        db.settings = makeSettings();
        return answer();
      });

      await press('Rút đề nghị', await rowOf(LOCK_DAY));

      expect(await screen.findByText(sentence)).toBeInTheDocument();
      // The row is read again.
      await waitFor(async () => expect(buttonsOf(await rowOf(LOCK_DAY))).toEqual(['Sửa']));
    });
  });

  it('X1 "Gửi" of a parameter again after no answer: one file, named the same', async () => {
    open();
    const dialog = await openDialog(LOCK_DAY);
    await retype(dialog, 'Giá trị mới', '15');
    await press('Lưu', dialog);
    const { bodies, countUploads } = await sendEvidenceTwice(
      ['patch', '/control-settings/parameters/:key'],
      () => HttpResponse.json(makeSettings()),
    );

    expect(bodies[0]).toMatchObject({ value: 15, evidenceFileIds: ['f-1'] });
    expect(bodies[1]).toEqual(bodies[0]);
    expect(countUploads()).toBe(1);
  });

  describe('who has "Sửa" and "Rút đề nghị" of a parameter (4a, 3b, QT-83 c2, QT-16.2 a)', () => {
    it.each([
      ['H91 View only', { actions: [View] }, false, [], []],
      ['H92, R92 not the requester', {}, false, ['Sửa'], ['Sửa']],
      ['H90 the requester', {}, true, ['Sửa', 'Rút đề nghị'], ['Sửa']],
      ['R87 "Sửa" without "Đổi chính sách"', { actions: [View, Update] }, false, [], []],
      ['R84, R85, R91 an inactive company, the requester', { company: INACTIVE }, true, [], []],
      ['R86 an inactive company, View only', { company: INACTIVE, actions: [View] }, false, [], []],
    ])('%s', async (_case, options, canWithdraw, onWaiting, onOther) => {
      open({ ...options, settings: makeWaiting(canWithdraw) });

      const waiting = await rowOf(LOCK_DAY);
      expect(buttonsOf(waiting)).toEqual(onWaiting);
      expect(buttonsOf(await rowOf(ISSUE_DAYS))).toEqual(onOther);
      // What waits still shows to everyone.
      expect(waiting).toHaveTextContent('Chờ xác nhận');
    });

    it('H92 "Sửa" of a parameter that waits is off and says why', async () => {
      open({ settings: makeWaiting(false) });

      const edit = within(await rowOf(LOCK_DAY)).getByRole('button', { name: 'Sửa' });
      expect(edit).toBeDisabled();
      await userEvent.hover(edit.parentElement as HTMLElement);
      expect((await screen.findAllByText(PENDING_TIP)).length).toBeGreaterThan(0);
    });
  });

  describe('who has "Sửa" of a CEO option (Lựa chọn của Tổng giám đốc 2a, QT-16.2 a)', () => {
    const note = /^Chỉ Tổng giám đốc của .+ đổi được lựa chọn này$/;

    it.each([
      ['H93 a CEO', {}, true, [false], false],
      ['H93 not a CEO', {}, false, [true], true],
      ['R90 View only', { actions: [View] }, false, [true], true],
      ['R88 a CEO, the company inactive', { company: INACTIVE }, true, [], false],
      ['R89 not a CEO, the company inactive', { company: INACTIVE }, false, [], true],
    ])('%s', async (_case, options, canEditCeoOptions, buttonsOff, isNoteShown) => {
      open({ ...options, settings: makeSettings({ canEditCeoOptions }) });

      const buttons = within(await rowOf(REMINDER)).queryAllByRole('button', { name: 'Sửa' });
      expect(buttons.map((button) => (button as HTMLButtonElement).disabled)).toEqual(buttonsOff);
      expect(screen.queryAllByText(note)).toHaveLength(isNoteShown ? 1 : 0);
    });
  });

  describe('"Lý do" of the two dialogs (mục 2.3 dòng 9)', () => {
    /** "Sửa tham số" with the confirmation off. */
    const openParameter = async () => {
      const sent: unknown[] = [];
      open({ settings: makeSettings({ requiresCeoConfirmation: false }) });
      server.use(
        http.patch('*/api/backend/control-settings/parameters/:key', async ({ request }) => {
          sent.push(await request.json());
          return HttpResponse.json(makeSettings());
        }),
      );
      const dialog = await openDialog(LOCK_DAY);
      await retype(dialog, 'Giá trị mới', '15');
      return { dialog, sent };
    };
    /** "Sửa lựa chọn" with a value off the law, which asks for a reason. */
    const openChoice = async () => {
      const sent: unknown[] = [];
      open();
      server.use(
        http.patch('*/api/backend/accounting-policies/:id/:key', async ({ request }) => {
          sent.push(await request.json());
          return HttpResponse.json(makeYear(true));
        }),
      );
      const dialog = await openDialog(MONTHS);
      await retype(dialog, 'Giá trị', '24');
      await userEvent.click(within(dialog).getByLabelText('Quy chế dẫn chiếu'));
      await userEvent.click(await screen.findByRole('option', { name: '01/2027/QC-HL' }));
      return { dialog, sent };
    };

    it.each([
      ['H98 "Sửa tham số"', openParameter],
      ['H99 "Sửa lựa chọn"', openChoice],
    ])('%s: Enter starts a line and saves nothing; the lines are kept', async (_case, start) => {
      const { dialog, sent } = await start();
      const reason = within(dialog).getByLabelText('Lý do');

      await userEvent.type(reason, 'Dòng một{Enter}Dòng hai');
      expect(reason).toHaveValue('Dòng một\nDòng hai');
      expect(sent).toEqual([]);
      await press('Lưu', dialog);

      await waitFor(() =>
        expect(sent).toEqual([expect.objectContaining({ reason: 'Dòng một\nDòng hai' })]),
      );
    });

    it.each([
      ['E82 "Sửa tham số"', openParameter],
      ['E83 "Sửa lựa chọn"', openChoice],
    ])('%s: 1.000 characters are saved, and nothing is said', async (_case, start) => {
      const { dialog, sent } = await start();

      await userEvent.click(within(dialog).getByLabelText('Lý do'));
      await userEvent.paste('a'.repeat(1000));
      expect(within(dialog).queryByText(REASON_CUT)).not.toBeInTheDocument();
      await press('Lưu', dialog);

      await waitFor(() =>
        expect(sent).toEqual([expect.objectContaining({ reason: 'a'.repeat(1000) })]),
      );
    });

    it.each([
      ['E86 "Sửa tham số"', openParameter],
      ['E87 "Sửa lựa chọn"', openChoice],
    ])('%s: a longer paste is cut and says so; typing stops there', async (_case, start) => {
      const { dialog } = await start();
      const reason = within(dialog).getByLabelText('Lý do');

      await userEvent.click(reason);
      await userEvent.paste('a'.repeat(1001));
      expect(reason).toHaveValue('a'.repeat(1000));
      expect(within(dialog).getByText(REASON_CUT)).toBeInTheDocument();
      await userEvent.type(reason, 'b');

      expect(reason).toHaveValue('a'.repeat(1000));
    });

    it.each([
      ['R96 "Sửa tham số"', openParameter],
      ['R97 "Sửa lựa chọn"', openChoice],
    ])('%s: one that got past the box is not sent, and is told', async (_case, start) => {
      const { dialog, sent } = await start();

      fireEvent.change(within(dialog).getByLabelText('Lý do'), {
        target: { value: 'a'.repeat(1001) },
      });
      await press('Lưu', dialog);

      expect(await within(dialog).findByText(REASON_TOO_LONG)).toBeInTheDocument();
      expect(sent).toEqual([]);
    });

    it.each([
      [
        'R103 "Sửa tham số"',
        openParameter,
        { code: EApiErrorCode.ControlReasonTooLong, message: 'refused' },
      ],
      [
        'R104 "Sửa lựa chọn"',
        openChoice,
        {
          code: EApiErrorCode.FieldsRejected,
          message: 'refused',
          fieldErrors: [{ field: 'reason', code: EApiErrorCode.PolicyReasonTooLong, mentions: [] }],
        },
      ],
    ])('%s: one the backend refuses is told under "Lý do"', async (_case, start, body) => {
      const { dialog } = await start();
      const refuse = () => HttpResponse.json(body, { status: 400 });
      server.use(
        http.patch('*/api/backend/control-settings/parameters/:key', refuse),
        http.patch('*/api/backend/accounting-policies/:id/:key', refuse),
      );
      const reason = within(dialog).getByLabelText('Lý do');
      await userEvent.type(reason, 'Rút ngắn');
      await press('Lưu', dialog);

      expect(await within(dialog).findByText(REASON_TOO_LONG)).toBeInTheDocument();
      expect(within(dialog).getAllByRole('alert')).toHaveLength(1);
      expect(reason).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('R98 a company made inactive while the screen is open (MSG-CHUNG-08)', () => {
    // The session still says the company is active: only the backend knows.
    const openRefused = (options: IOpenOptions) => {
      const refused = () =>
        HttpResponse.json(
          { code: EApiErrorCode.CompanyInactive, message: 'refused' },
          { status: 403 },
        );
      open({ ...options, company: mindraFixture });
      server.use(
        http.patch('*/api/backend/control-settings/parameters/:key', refused),
        http.patch('*/api/backend/control-settings/ceo-options/:key', refused),
        http.patch('*/api/backend/accounting-policies/:id/:key', refused),
        http.post('*/api/backend/accounting-policies/:id/apply', refused),
        http.patch('*/api/backend/accounting-regulations/:id', refused),
        http.delete('*/api/backend/accounting-regulations/:id', refused),
      );
    };
    const saveIn = async (rowName: string) => press('Lưu', await openDialog(rowName));

    it.each<[string, IOpenOptions, () => Promise<void>]>([
      [
        '"Lưu" of a parameter',
        { settings: makeSettings({ requiresCeoConfirmation: false }) },
        async () => {
          const dialog = await openDialog(LOCK_DAY);
          await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Rút ngắn');
          await press('Lưu', dialog);
        },
      ],
      [
        '"Gửi" of the send dialog',
        {},
        async () => {
          await saveIn(LOCK_DAY);
          const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
          await userEvent.type(within(send).getByLabelText(/Lý do/), 'Rút ngắn');
          await press('Gửi', send);
        },
      ],
      [
        '"Lưu" of a CEO option',
        { settings: makeSettings({ canEditCeoOptions: true }) },
        async () => saveIn(REMINDER),
      ],
      ['"Lưu" of a policy choice', {}, async () => saveIn(MONTHS)],
      [
        '"Áp dụng cho năm"',
        { year: makeYear(false) },
        async () => {
          await rowOf(MONTHS);
          await press('Áp dụng cho năm');
        },
      ],
      ['"Lưu" of a regulation', { route: REGULATIONS }, async () => saveIn('01/2027/QC-HL')],
      [
        '"Xóa" of a regulation',
        { route: REGULATIONS },
        async () => {
          await press('Xóa', await rowOf('01/2027/QC-HL'));
          await press('Xóa', await screen.findByRole('dialog'));
        },
      ],
    ])('%s names the company', async (_case, options, act) => {
      openRefused(options);
      await act();

      expect(
        await screen.findByText(
          'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
        ),
      ).toBeInTheDocument();
    });
  });
});
