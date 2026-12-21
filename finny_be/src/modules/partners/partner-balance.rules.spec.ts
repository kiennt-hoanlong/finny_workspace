import { ECompanyRole } from '@finny/shared';
import { IPartnerExposure } from '../journal/partner-entries.service';
import { composeCompanyBalances, composeVoucherImpact } from './partner-balance.rules';

const hoanLong = { id: 'c-hl', code: 'HL', name: 'Hoàn Long' };
const mindra = { id: 'c-md', code: 'MD', name: 'Mindra' };
const hongThai = { id: 'c-ht', code: 'HT', name: 'Hồng Thái' };

const exposureAt = (companyId: string, over: Partial<IPartnerExposure> = {}): IPartnerExposure => ({
  partnerId: 'p-1',
  companyId,
  receivable: 0,
  payable: 44_000_000,
  draftCount: 2,
  ...over,
});

describe('composeCompanyBalances (FIN-03 QT-11.1 b)', () => {
  it('gives the figures to an accountant, the name to another role, one line for the rest', () => {
    const exposures = [exposureAt('c-hl'), exposureAt('c-md'), exposureAt('c-ht')];
    const hidden = { receivable: null, payable: null, unpostedVoucherCount: null };

    expect(
      composeCompanyBalances(
        exposures,
        [hoanLong, hongThai, mindra],
        [
          { companyId: 'c-hl', role: ECompanyRole.Requester },
          { companyId: 'c-hl', role: ECompanyRole.ChiefAccountant },
          { companyId: 'c-md', role: ECompanyRole.Requester },
        ],
      ),
    ).toEqual([
      { company: hoanLong, receivable: 0, payable: 44_000_000, unpostedVoucherCount: 2 },
      { company: mindra, ...hidden },
      { company: null, ...hidden },
    ]);
  });

  it('is one line for every company the viewer holds no role at', () => {
    expect(
      composeCompanyBalances([exposureAt('c-hl'), exposureAt('c-md')], [hoanLong, mindra], []),
    ).toHaveLength(1);
    expect(composeCompanyBalances([], [hoanLong], [])).toEqual([]);
  });
});

describe('composeVoucherImpact (FIN-03 UC 4.9 step 2)', () => {
  const row = { partnerId: 'p-1', companyId: 'c-hl' };

  it('adds the companies together, the drafts by voucher type', () => {
    expect(
      composeVoucherImpact([
        { ...row, documentTypeName: 'Phiếu chi', isDraft: true, count: 2 },
        { ...row, companyId: 'c-md', documentTypeName: 'Phiếu chi', isDraft: true, count: 1 },
        { ...row, documentTypeName: null, isDraft: true, count: 1 },
        { ...row, documentTypeName: 'Phiếu chi', isDraft: false, count: 3 },
        { ...row, documentTypeName: 'Phiếu kế toán', isDraft: false, count: 1 },
      ]),
    ).toEqual({
      unpostedVouchers: [
        { voucherType: 'Phiếu chi', count: 3 },
        { voucherType: null, count: 1 },
      ],
      postedVoucherCount: 4,
    });
  });
});
