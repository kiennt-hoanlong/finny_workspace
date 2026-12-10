import { ECompanyRole, EPartnerCodeChangeSkipReason } from '@finny/shared';

import { createI18n } from '@/i18n';
import {
  partnerCodeChangeAtChiefAccountantFixture,
  partnerCodeChangeFixture,
  partnerCodeChangeFullPreviewFixture,
  partnerCodeChangePreviewFixture,
  partnerCodeChangeRejectedFixture,
} from '@/test-utils';

import {
  formatCodeChangeApprovers,
  formatCodeChangeStepSummary,
  formatCodeChangeSubmitter,
  toCodeChangeStepRow,
} from './code-change-format';

import type { IPartnerCodeChangePreview } from '@finny/shared';

const t = createI18n('vi').getFixedT('vi', 'partner');

/** `submittedAt` of the fixture is 02:00 UTC: 09:00 in Vietnam time, as design 4.10 writes it. */
const SENT_AT = '15/01/2027 09:00';
const [chiefAccountantPreview, ceoPreview] = partnerCodeChangeFullPreviewFixture.steps;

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
