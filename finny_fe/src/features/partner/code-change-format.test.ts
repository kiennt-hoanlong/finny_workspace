import {
  EApiErrorCode,
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStepStatus,
} from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiContractError, ApiError, NetworkError } from '@/lib';
import {
  hoanLongFixture,
  mindraFixture,
  partnerCodeChangeAtChiefAccountantFixture,
  partnerCodeChangeFixture,
  partnerCodeChangeFullPreviewFixture,
  partnerCodeChangePreviewFixture,
  partnerCodeChangeRejectedFixture,
} from '@/test-utils';

import {
  formatCodeChangeApprovers,
  formatCodeChangeMisaReminder,
  formatCodeChangeStepSummary,
  formatCodeChangeSubmitter,
  getCodeChangeCommandErrorText,
  getCodeChangeSendErrorText,
  isLastCodeChangeStep,
  toCodeChangeStepRow,
} from './code-change-format';

import type { IPartnerCodeChangePreview } from '@finny/shared';

const i18n = createI18n('vi');
const t = i18n.getFixedT('vi', 'partner');
const tCommon = i18n.getFixedT('vi', 'common');

/** `submittedAt` of the fixture is 02:00 UTC: 09:00 in Vietnam time, as design 4.10 writes it. */
const SENT_AT = '15/01/2027 09:00';
const [chiefAccountantPreview, ceoPreview] = partnerCodeChangeFullPreviewFixture.steps;

const { Approved, Rejected, Skipped, Undecided, Upcoming, Waiting } = EPartnerCodeChangeStepStatus;

const refusal = (code: EApiErrorCode, status = 409): ApiError =>
  new ApiError(status, 'English', { code, message: 'English' });

/** The server broke down, and undid what it had written. */
const breakdown = new ApiError(500, 'Boom', {
  code: EApiErrorCode.Internal,
  message: 'Boom',
  requestId: 'req-4f2a',
});

describe('formatCodeChangeSubmitter', () => {
  it('names the sender by the roles held when sending, then when', () => {
    expect(formatCodeChangeSubmitter(partnerCodeChangeFixture, t)).toBe(
      `Kế toán trưởng, ${SENT_AT}`,
    );
    expect(
      formatCodeChangeSubmitter(
        {
          ...partnerCodeChangeFixture,
          submitterRoles: [ECompanyRole.Accountant, ECompanyRole.Cashier],
        },
        t,
      ),
    ).toBe(`Kế toán, Thủ quỹ, ${SENT_AT}`);
  });

  it('names a sender who held no role', () => {
    expect(formatCodeChangeSubmitter({ ...partnerCodeChangeFixture, submitterRoles: [] }, t)).toBe(
      `Demo User, ${SENT_AT}`,
    );
  });
});

describe('toCodeChangeStepRow', () => {
  it('names who decides a step that waits or comes next', () => {
    const [waiting, upcoming] = partnerCodeChangeAtChiefAccountantFixture.steps.map((step) =>
      toCodeChangeStepRow(step, t),
    );

    expect(waiting).toMatchObject({
      name: 'Bước kế toán trưởng',
      actor: 'Kế toán trưởng Hoàn Long',
      time: '',
      note: '',
    });
    expect(upcoming).toMatchObject({
      name: 'Bước Tổng giám đốc',
      actor: 'Tổng giám đốc Hoàn Long',
    });
  });

  it.each([
    [
      EPartnerCodeChangeSkipReason.SubmitterHoldsRole,
      'Bỏ qua, người gửi giữ vai trò Kế toán trưởng',
    ],
    [
      EPartnerCodeChangeSkipReason.NoOtherHolder,
      'Bỏ qua, không còn ai khác người gửi giữ vai trò Kế toán trưởng',
    ],
    [
      EPartnerCodeChangeSkipReason.RemindedTwice,
      'Bỏ qua, đã nhắc hai lần mà chưa ai duyệt hay từ chối',
    ],
  ])('says why a step was skipped (%s), and names nobody for it', (skipReason, note) => {
    const [skipped] = partnerCodeChangeFixture.steps;

    expect(skipped && toCodeChangeStepRow({ ...skipped, skipReason }, t)).toMatchObject({
      actor: '',
      note,
    });
  });

  it('gives a rejected step its time and its reason, and names nobody for a step never reached', () => {
    const [rejected, undecided] = partnerCodeChangeRejectedFixture.steps.map((step) =>
      toCodeChangeStepRow(step, t),
    );

    expect(rejected).toMatchObject({
      actor: 'Kế toán trưởng Hoàn Long',
      // 01:15 UTC is 08:15 in Vietnam time.
      time: '16/01/2027 08:15',
      note: 'Mã DT00210 đã dành cho nhóm khách hàng xuất khẩu',
    });
    expect(undecided).toMatchObject({ actor: '', time: '', note: '' });
  });
});

describe('formatCodeChangeStepSummary', () => {
  it('joins who and when, leaving out what the step does not have', () => {
    const row = { actor: 'Tổng giám đốc Hoàn Long', time: '15/01/2027 14:00' };
    const [skipped] = partnerCodeChangeFixture.steps;
    const base = skipped && toCodeChangeStepRow(skipped, t);

    expect(base && formatCodeChangeStepSummary({ ...base, ...row })).toBe(
      'Tổng giám đốc Hoàn Long · 15/01/2027 14:00',
    );
    expect(base && formatCodeChangeStepSummary({ ...base, ...row, time: '' })).toBe(
      'Tổng giám đốc Hoàn Long',
    );
    expect(base && formatCodeChangeStepSummary(base)).toBe('');
  });
});

describe('formatCodeChangeApprovers', () => {
  const previewOf = (steps: IPartnerCodeChangePreview['steps']): IPartnerCodeChangePreview => ({
    ...partnerCodeChangeFullPreviewFixture,
    steps,
  });

  it('says that only the CEO approves a request its sender would approve first', () => {
    expect(formatCodeChangeApprovers(partnerCodeChangePreviewFixture, t)).toBe(
      'Bạn giữ vai trò Kế toán trưởng ở Hoàn Long nên chỉ cần Tổng giám đốc duyệt.',
    );
  });

  it('names both approvers in turn when both steps run', () => {
    expect(formatCodeChangeApprovers(partnerCodeChangeFullPreviewFixture, t)).toBe(
      'Kế toán trưởng rồi Tổng giám đốc của Hoàn Long lần lượt duyệt.',
    );
  });

  it('names the company of each step when the CEO step passes to another company', () => {
    const steps = [
      chiefAccountantPreview,
      ceoPreview && { ...ceoPreview, company: { id: 'c-2', code: 'MDR', name: 'Mindra' } },
    ].filter((step) => step !== undefined);

    expect(formatCodeChangeApprovers(previewOf(steps), t)).toBe(
      'Kế toán trưởng Hoàn Long rồi Tổng giám đốc Mindra lần lượt duyệt.',
    );
  });

  it('says that only the chief accountant approves a request sent by the CEO', () => {
    const steps = [
      chiefAccountantPreview,
      ceoPreview && { ...ceoPreview, skipReason: EPartnerCodeChangeSkipReason.SubmitterHoldsRole },
    ].filter((step) => step !== undefined);

    expect(formatCodeChangeApprovers(previewOf(steps), t)).toBe(
      'Bạn giữ vai trò Tổng giám đốc ở Hoàn Long nên chỉ cần Kế toán trưởng duyệt.',
    );
  });

  it('says that nobody else holds the role when that is why a step is skipped', () => {
    const steps = [
      chiefAccountantPreview && {
        ...chiefAccountantPreview,
        skipReason: EPartnerCodeChangeSkipReason.NoOtherHolder,
      },
      ceoPreview,
    ].filter((step) => step !== undefined);

    expect(formatCodeChangeApprovers(previewOf(steps), t)).toBe(
      'Hoàn Long không còn ai khác giữ vai trò Kế toán trưởng nên chỉ cần Tổng giám đốc duyệt.',
    );
  });

  it('has no sentence when no step would run', () => {
    const steps = partnerCodeChangeFullPreviewFixture.steps.map((step) => ({
      ...step,
      skipReason: EPartnerCodeChangeSkipReason.SubmitterHoldsRole,
    }));

    expect(formatCodeChangeApprovers(previewOf(steps), t)).toBeNull();
  });
});

describe('isLastCodeChangeStep', () => {
  const { Ceo, ChiefAccountant } = ECompanyRole;

  it.each([
    ['the CEO step after the chief accountant approved', Approved, Waiting, Ceo, true],
    ['the CEO step after the other one was skipped', Skipped, Waiting, Ceo, true],
    // UC 4.10 5b: the sender is the CEO.
    ['the only step of a request the CEO sent', Waiting, Skipped, ChiefAccountant, true],
    ['a step already approved, the code changed', Approved, Approved, Ceo, false],
    ['the first of two steps', Waiting, Upcoming, ChiefAccountant, false],
    ['a step after a rejection', Rejected, Undecided, Ceo, false],
  ] as const)('knows %s', (_case, chiefAccountant, ceo, role, isLast) => {
    const steps = [
      { role: ChiefAccountant, status: chiefAccountant },
      { role: Ceo, status: ceo },
    ];

    expect(isLastCodeChangeStep(steps, role)).toBe(isLast);
  });
});

describe('formatCodeChangeMisaReminder', () => {
  it('names every company whose MISA needs the new code (UC 4.10 8, QT-25 d)', () => {
    const misaCompanies = [hoanLongFixture, mindraFixture];

    expect(formatCodeChangeMisaReminder({ ...partnerCodeChangeFixture, misaCompanies }, t)).toBe(
      'Nhớ đổi mã này bên MISA của Hoàn Long, Mindra: DT00126 thành DT00200',
    );
  });

  it('says nothing while the code has not changed', () => {
    expect(formatCodeChangeMisaReminder(partnerCodeChangeFixture, t)).toBeUndefined();
  });
});

describe('getCodeChangeCommandErrorText', () => {
  const facts = { company: 'Mindra', newCode: 'DT00200' };
  const getText = (error: unknown, isLastApproval = false): string =>
    getCodeChangeCommandErrorText(error, { ...facts, isLastApproval }, t, tCommon);

  it('names the code another partner took meanwhile (UC 4.10 6c)', () => {
    expect(getText(refusal(EApiErrorCode.PartnerCodeTaken), true)).toBe(
      'Mã DT00200 đã được đối tác khác dùng. Hãy từ chối yêu cầu để người gửi nhập mã khác',
    );
  });

  it('says that nothing changed when the approval that changes the code broke down (6c)', () => {
    expect(getText(breakdown, true)).toBe(
      'Đổi mã không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    );
  });

  it('gives any other command the code to look the failure up by (MSG-CHUNG-33)', () => {
    expect(getText(breakdown)).toBe(
      'Hệ thống gặp lỗi, mã tra cứu req-4f2a. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    );
  });

  it.each([
    ['a gateway that gave up', new ApiError(504, 'Gateway Timeout'), 'error.timeout'],
    ['a gateway with a bad answer', new ApiError(502, 'Bad Gateway'), 'error.unavailable'],
    ['a server that is down', new ApiError(503, 'Service Unavailable'), 'error.unavailable'],
    [
      'a request that took too long',
      new DOMException('The request took too long', 'TimeoutError'),
      'error.timeout',
    ],
    ['a lost connection', new NetworkError(), 'error.network'],
    // The answer came, 2xx, in a shape the page does not know.
    ['an answer nobody can read', new ApiContractError(new Error('Bad shape')), 'error.unexpected'],
  ] as const)('does not say that nothing changed after %s', (_case, error, key) => {
    expect(getText(error, true)).toBe(tCommon(key));
  });

  it('keeps the words a refusal has of its own', () => {
    expect(getText(refusal(EApiErrorCode.PartnerCodeChangeDecided), true)).toBe(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );
    expect(getText(refusal(EApiErrorCode.CompanyInactive, 403), true)).toBe(
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    );
    expect(getText(refusal(EApiErrorCode.Forbidden, 403), true)).toBe(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
  });
});

describe('getCodeChangeSendErrorText', () => {
  it('names the partner whose request still waits (MSG-CHUNG-09)', () => {
    expect(
      getCodeChangeSendErrorText(
        refusal(EApiErrorCode.PartnerCodeChangePending),
        { company: 'Mindra', code: 'DT00126' },
        t,
        tCommon,
      ),
    ).toBe(
      'Đối tác DT00126 đang có yêu cầu đổi mã chờ duyệt nên chưa gửi yêu cầu mới được. ' +
        'Hãy chờ kết quả hoặc rút yêu cầu đó',
    );
  });
});
