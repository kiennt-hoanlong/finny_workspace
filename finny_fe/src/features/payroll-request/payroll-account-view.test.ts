import { EPayrollRequestKind } from '@finny/shared';

import { composePayrollAccountView, composeSentNotice } from './payroll-account-view';

import type { IProfilePersonalData } from '@finny/shared';

const { Add, Change, Remove } = EPayrollRequestKind;

const block = (overrides: Partial<IProfilePersonalData> = {}): IProfilePersonalData => ({
  employeeId: 'e-12',
  employeeCode: 'NV012',
  companyId: 'c-mdr',
  companyName: 'Mindra',
  isCompanyActive: true,
  payrollAccount: {
    bank: { id: 'b-vcb', code: 'VCB', name: 'Vietcombank' },
    accountNo: '*********6543',
    holder: 'TRUONG BO PHAN QC',
  },
  citizenId: null,
  personalTaxCode: null,
  socialInsuranceNo: null,
  pendingRequest: null,
  lastRejectedRequest: null,
  canSubmitPayrollRequest: true,
  ...overrides,
});

const pendingOf = (kind: EPayrollRequestKind) => ({
  id: 'r-1',
  kind,
  // 23:30 on 02/01/2027 in Vietnam.
  submittedAt: '2027-01-02T16:30:00.000Z',
  canWithdraw: true,
});

describe('the payroll account block of "Hồ sơ của tôi" (UC 4.2 H1a, H1b)', () => {
  it('offers "Đề nghị nhập" and says how to ask when the record has no account (H53)', () => {
    expect(composePayrollAccountView(block({ payrollAccount: null }))).toEqual({
      kinds: [Add],
      notices: [{ type: 'empty' }],
      withdrawable: null,
    });
  });

  it('offers "Đề nghị đổi" and "Đề nghị bỏ", and says nothing, when it has one (H52)', () => {
    expect(composePayrollAccountView(block())).toEqual({
      kinds: [Change, Remove],
      notices: [],
      withdrawable: null,
    });
  });

  it.each([Add, Change, Remove])(
    'names the kind and the day of a %s request that waits, with "Rút đề nghị" and no other button (Đ1a)',
    (kind) => {
      const pending = pendingOf(kind);

      expect(
        composePayrollAccountView(
          block({ pendingRequest: pending, canSubmitPayrollRequest: false }),
        ),
      ).toEqual({
        kinds: [],
        notices: [{ type: 'pending', kind, date: '02/01/2027' }],
        withdrawable: pending,
      });
    },
  );

  it('writes the day a request was sent in Vietnam time, either side of midnight (E56)', () => {
    const [notice] = composePayrollAccountView(
      block({ pendingRequest: { ...pendingOf(Change), submittedAt: '2027-01-02T17:30:00.000Z' } }),
    ).notices;

    expect(notice).toMatchObject({ date: '03/01/2027' });
  });

  it('offers no "Rút đề nghị" for a request someone else sent (QT-44.6 c)', () => {
    const pending = { ...pendingOf(Change), canWithdraw: false };

    expect(
      composePayrollAccountView(block({ pendingRequest: pending, canSubmitPayrollRequest: false }))
        .withdrawable,
    ).toBeNull();
  });

  it('says why the latest request was rejected, and offers to ask again (H57, E46)', () => {
    const rejected = { submittedAt: '2027-01-02T02:00:00.000Z', reason: 'Sai tên chủ tài khoản' };
    const notice = { type: 'rejected', date: '02/01/2027', reason: 'Sai tên chủ tài khoản' };

    expect(composePayrollAccountView(block({ lastRejectedRequest: rejected }))).toMatchObject({
      kinds: [Change, Remove],
      notices: [notice],
    });
    expect(
      composePayrollAccountView(block({ payrollAccount: null, lastRejectedRequest: rejected })),
    ).toMatchObject({ kinds: [Add], notices: [notice] });
  });

  it('offers nothing and says the company is inactive, the account still shown (H58)', () => {
    const inactive = { isCompanyActive: false, canSubmitPayrollRequest: false };
    const notice = { type: 'inactive', company: 'Mindra' };

    expect(composePayrollAccountView(block(inactive))).toEqual({
      kinds: [],
      notices: [notice],
      withdrawable: null,
    });
    expect(
      composePayrollAccountView(
        block({
          ...inactive,
          payrollAccount: null,
          lastRejectedRequest: { submittedAt: '2027-01-02T02:00:00.000Z', reason: 'x' },
        }),
      ).notices,
    ).toEqual([notice]);
  });

  it('keeps "Rút đề nghị" on a waiting request of an inactive company: the answer says why not (E61)', () => {
    const pending = pendingOf(Change);

    expect(
      composePayrollAccountView(
        block({ isCompanyActive: false, canSubmitPayrollRequest: false, pendingRequest: pending }),
      ),
    ).toMatchObject({ kinds: [], withdrawable: pending });
  });
});

describe('the sentence "Đã gửi" (Bảng 3.6, Đ2d)', () => {
  const HR_HEAD = 'HR_HEAD' as const;
  const CEO = 'CEO' as const;

  it('names the HR head, with the company when it is another one', () => {
    expect(
      composeSentNotice({ role: HR_HEAD, companyName: 'Hoàn Long', isOtherCompany: false }),
    ).toEqual({ key: 'sent.HR_HEAD', company: 'Hoàn Long' });
    expect(
      composeSentNotice({ role: HR_HEAD, companyName: 'Hoàn Long', isOtherCompany: true }),
    ).toEqual({ key: 'sent.HR_HEAD_OTHER', company: 'Hoàn Long' });
  });

  it('names the director without a company, whichever company the director is of (E43)', () => {
    expect(
      composeSentNotice({ role: CEO, companyName: 'Hoàn Long', isOtherCompany: true }),
    ).toEqual({ key: 'sent.CEO', company: 'Hoàn Long' });
  });

  it('says nobody may confirm yet when there is nobody (QT-44.5 h)', () => {
    expect(composeSentNotice(null)).toEqual({ key: 'sent.NOBODY', company: '' });
  });
});
