import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EControlSettingKey,
  EPermissionAction,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { makeFiscalYear, renderFin02App, server, stubModalDialogs } from '@/test-utils';

import { routes } from '../router';

import type { IAccountingPolicyYear, IControlSettings } from '@finny/shared';

const { View, ChangePolicy } = EPermissionAction;
const { PeriodLockDeadlineDay, FsIssueDeadlineDays, CeoConfirmsThresholdChange } =
  EControlSettingKey;
const { ReminderIntervalDays } = EControlSettingKey;
const { ToolAllocationMaxMonths } = EAccountingPolicyKey;
const CHOICES = '/catalogs/accounting-policies?tab=choices';
const LOCK_DAY = 'Hạn khóa kỳ, ngày của tháng sau';
const REMINDER = 'Số ngày nhắc lại';
const MONTHS = 'Số tháng phân bổ công cụ dụng cụ tối đa';
const READ_AT = '2027-01-12T03:05:00.000Z';
/** 11:00 on 12/01/2027 in Vietnam. */
const SAVED_AT = '2027-01-12T04:00:00.000Z';

const makeYear = (months: string, updatedAt: string | null): IAccountingPolicyYear => ({
  fiscalYearId: 'fy-2027',
  year: 2027,
  isApplied: updatedAt !== null,
  choices: POLICY_DEFINITIONS.map(({ key, lawValue, legalBasis, isFixed }) => {
    const value = key === ToolAllocationMaxMonths ? months : lawValue;
    return {
      key,
      value,
      legalBasis,
      regulation: null,
      reason: null,
      isFixed,
      isLocked: false,
      isAtLaw: isPolicyValueAtLaw(key, value),
      updatedAt,
    };
  }),
});

const makeSettings = (
  requiresCeoConfirmation: boolean,
  updatedAt: string | null = null,
  value = 20,
  confirmationUpdatedAt: string | null = null,
): IControlSettings => ({
  parameters: [
    { key: PeriodLockDeadlineDay, value, pending: null, updatedAt },
    { key: FsIssueDeadlineDays, value: 90, pending: null, updatedAt: null },
  ],
  ceoOptions: [
    {
      key: CeoConfirmsThresholdChange,
      value: Number(requiresCeoConfirmation),
      pending: null,
      updatedAt: confirmationUpdatedAt,
    },
    { key: ReminderIntervalDays, value: 5, pending: null, updatedAt },
  ],
  requiresCeoConfirmation,
  canEditCeoOptions: true,
});

/** The tab over a backend whose rows the test changes; every write is refused with `refusal`. */
const openTab = async (
  first: { settings?: IControlSettings; year?: IAccountingPolicyYear },
  refusal: { code: EApiErrorCode; mentions: string[] },
) => {
  const db = {
    settings: first.settings ?? makeSettings(false),
    year: first.year ?? makeYear('36', READ_AT),
  };
  const sent: unknown[] = [];
  const refuse = async ({ request }: { request: Request }) => {
    sent.push(await request.json());
    return HttpResponse.json({ ...refusal, message: 'refused' }, { status: 409 });
  };
  server.use(
    http.get('*/api/backend/accounting-regulations', () => HttpResponse.json([])),
    http.get('*/api/backend/accounting-regulations/options', () => HttpResponse.json([])),
    http.get('*/api/backend/fiscal-years', () =>
      HttpResponse.json([makeFiscalYear({ id: 'fy-2027', year: 2027 })]),
    ),
    http.get('*/api/backend/accounting-policies/:id', () => HttpResponse.json(db.year)),
    http.get('*/api/backend/control-settings', () => HttpResponse.json(db.settings)),
    http.patch('*/api/backend/control-settings/parameters/:key', refuse),
    http.patch('*/api/backend/control-settings/ceo-options/:key', refuse),
    http.patch('*/api/backend/accounting-policies/:id/:key', refuse),
  );
  const { queryClient } = renderFin02App({
    routes,
    route: CHOICES,
    actions: [View, ChangePolicy],
  });
  await screen.findByRole('row', { name: new RegExp(LOCK_DAY) });
  await screen.findByRole('row', { name: new RegExp(MONTHS) });
  return {
    db,
    sent,
    /** Another session saved: the list behind the dialog reads it, as on coming back to the tab. */
    readAgain: async () => act(async () => queryClient.invalidateQueries()),
  };
};

const rowOf = (name: string) =>
  screen.getByRole('row', { name: new RegExp(`^${name}`), hidden: true });

const openDialog = async (name: string) => {
  await userEvent.click(within(rowOf(name)).getByRole('button', { name: 'Sửa' }));
  return screen.findByRole('dialog');
};

const press = async (dialog: HTMLElement, name: string) =>
  userEvent.click(within(dialog).getByRole('button', { name }));

const retype = async (dialog: HTMLElement, label: string, text: string) => {
  const input = within(dialog).getByLabelText(label);
  await userEvent.clear(input);
  await userEvent.type(input, text);
};

const NAME = 'Trần Thị B';
const parameterChanged = {
  code: EApiErrorCode.ControlSettingChanged,
  mentions: [PeriodLockDeadlineDay, NAME, 'CHIEF_ACCOUNTANT', SAVED_AT],
};
const PARAMETER_CHANGED =
  'Tham số Hạn khóa kỳ đã được Trần Thị B, Kế toán trưởng, đổi lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất';

describe('a record saved since its dialog was opened (US-04, FIN-02 2.3 dòng 6)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it.each([
    ['never saved', null],
    ['saved before', READ_AT],
  ])('H82 a parameter %s: sends its version, stays open and says who changed it', async (_, at) => {
    const { sent } = await openTab({ settings: makeSettings(false, at) }, parameterChanged);
    const dialog = await openDialog(LOCK_DAY);
    await retype(dialog, 'Giá trị mới', '15');
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Kịp báo cáo');
    await press(dialog, 'Lưu');

    expect(await within(dialog).findByText(PARAMETER_CHANGED)).toBeInTheDocument();
    expect(sent).toEqual([
      {
        value: 15,
        reason: 'Kịp báo cáo',
        expectedUpdatedAt: at,
        expectedConfirmationUpdatedAt: null,
      },
    ]);
    expect(screen.queryByText(/^Đã đổi tham số/)).not.toBeInTheDocument();
  });

  it('H82 a CEO option: sends its version, stays open and says who changed it', async () => {
    const { sent } = await openTab(
      { settings: makeSettings(false, READ_AT) },
      {
        code: EApiErrorCode.ControlSettingChangedByYou,
        mentions: [ReminderIntervalDays, SAVED_AT],
      },
    );
    const dialog = await openDialog(REMINDER);
    await retype(dialog, 'Giá trị', '7');
    await press(dialog, 'Lưu');

    expect(
      await within(dialog).findByText(
        'Bạn vừa đổi lựa chọn của Tổng giám đốc Số ngày nhắc lại ở thẻ trình duyệt khác lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ),
    ).toBeInTheDocument();
    expect(sent).toEqual([{ value: 7, expectedUpdatedAt: READ_AT }]);
    expect(screen.queryByText(/^Đã lưu lựa chọn/)).not.toBeInTheDocument();
  });

  it('H83 a parameter read again behind its dialog still goes with the version of the dialog', async () => {
    const { db, sent, readAgain } = await openTab(
      { settings: makeSettings(false, READ_AT) },
      parameterChanged,
    );
    const dialog = await openDialog(LOCK_DAY);
    db.settings = makeSettings(false, SAVED_AT, 12);
    await readAgain();
    await waitFor(() => expect(rowOf(LOCK_DAY)).toHaveTextContent('12'));
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Kịp báo cáo');
    await press(dialog, 'Lưu');

    await waitFor(() =>
      expect(sent).toEqual([expect.objectContaining({ expectedUpdatedAt: READ_AT })]),
    );
  });

  it('H83 so does a policy choice', async () => {
    const { db, sent, readAgain } = await openTab(
      {},
      {
        code: EApiErrorCode.PolicyChoiceChanged,
        mentions: [ToolAllocationMaxMonths, '2027', NAME, 'CHIEF_ACCOUNTANT', SAVED_AT],
      },
    );
    const dialog = await openDialog(MONTHS);
    db.year = makeYear('24', SAVED_AT);
    await readAgain();
    await waitFor(() => expect(rowOf(MONTHS)).toHaveTextContent('24 tháng'));
    await press(dialog, 'Lưu');

    expect(
      await within(dialog).findByText(
        'Lựa chọn chính sách Số tháng phân bổ công cụ dụng cụ tối đa năm 2027 đã được Trần Thị B, Kế toán trưởng, đổi lúc 11:00 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ),
    ).toBeInTheDocument();
    expect(sent).toEqual([expect.objectContaining({ value: '36', expectedUpdatedAt: READ_AT })]);
  });

  it('E74 a year someone else applied behind the dialog: nothing is sent, and it says so', async () => {
    const { db, sent, readAgain } = await openTab({ year: makeYear('36', null) }, parameterChanged);
    const dialog = await openDialog(MONTHS);
    db.year = makeYear('24', SAVED_AT);
    await readAgain();
    await waitFor(() => expect(rowOf(MONTHS)).toHaveTextContent('24 tháng'));
    await press(dialog, 'Lưu');

    expect(
      await within(dialog).findByText(
        'Năm này đã áp dụng lựa chọn chính sách. Hãy tải lại trang để xem bản mới nhất',
      ),
    ).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it('H84 with the confirmation on, the send dialog carries the version and tells the change', async () => {
    const { db, sent, readAgain } = await openTab(
      { settings: makeSettings(true, READ_AT) },
      parameterChanged,
    );
    const dialog = await openDialog(LOCK_DAY);
    await retype(dialog, 'Giá trị mới', '15');
    await press(dialog, 'Lưu');
    const send = await screen.findByRole('dialog');
    db.settings = makeSettings(true, SAVED_AT, 12);
    await readAgain();
    await userEvent.type(within(send).getByLabelText(/Lý do/), 'Rút ngắn');
    await press(send, 'Gửi');

    expect(await within(send).findByText(PARAMETER_CHANGED)).toBeInTheDocument();
    expect(sent).toEqual([expect.objectContaining({ value: 15, expectedUpdatedAt: READ_AT })]);
  });

  describe('the confirmation switched while "Sửa tham số" is open (US-04 V13)', () => {
    const switched = {
      code: EApiErrorCode.ControlSettingChanged,
      mentions: [CeoConfirmsThresholdChange, 'Nguyễn Văn Long', 'CEO', SAVED_AT],
    };
    const SWITCHED =
      /^Lựa chọn của Tổng giám đốc .+ đã được Nguyễn Văn Long, Tổng giám đốc, đổi lúc 11:00 12\/01\/2027\. Hãy tải lại trang để xem bản mới nhất$/;
    const expectNoToast = () =>
      expect(screen.queryByText(/^(Đã đổi tham số|Đã gửi Tổng giám đốc)/)).not.toBeInTheDocument();

    it('E84, E85 off when opened, on by now: keeps its form and its version, and says so', async () => {
      const { db, sent, readAgain } = await openTab(
        { settings: makeSettings(false, null, 20, READ_AT) },
        switched,
      );
      const dialog = await openDialog(LOCK_DAY);
      await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Kịp báo cáo');
      db.settings = makeSettings(true, null, 12, SAVED_AT);
      await readAgain();
      await waitFor(() => expect(rowOf(LOCK_DAY)).toHaveTextContent('12'));

      expect(within(dialog).getByLabelText('Lý do')).toHaveValue('Kịp báo cáo');
      await press(dialog, 'Lưu');

      expect(await within(dialog).findByText(SWITCHED)).toBeInTheDocument();
      expect(sent).toEqual([
        expect.objectContaining({ reason: 'Kịp báo cáo', expectedConfirmationUpdatedAt: READ_AT }),
      ]);
      expectNoToast();
    });

    it('E84, E85 on when opened, off by now: still goes to the send dialog, which says so', async () => {
      const { db, sent, readAgain } = await openTab(
        { settings: makeSettings(true, null, 20, READ_AT) },
        switched,
      );
      const dialog = await openDialog(LOCK_DAY);
      db.settings = makeSettings(false, null, 12, SAVED_AT);
      await readAgain();
      await waitFor(() => expect(rowOf(LOCK_DAY)).toHaveTextContent('12'));

      expect(within(dialog).queryByLabelText('Lý do')).not.toBeInTheDocument();
      await press(dialog, 'Lưu');
      const send = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
      await userEvent.type(within(send).getByLabelText(/Lý do/), 'Rút ngắn');
      await press(send, 'Gửi');

      expect(await within(send).findByText(SWITCHED)).toBeInTheDocument();
      expect(sent).toEqual([
        expect.objectContaining({ reason: 'Rút ngắn', expectedConfirmationUpdatedAt: READ_AT }),
      ]);
      expectNoToast();
    });
  });
});
