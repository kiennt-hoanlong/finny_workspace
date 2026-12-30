import { EAccountDueDateSource, ECompanyRole, EPartnerRole, EPartnerRoleHold } from '@finny/shared';
import { IPartnerExposure, IPartnerRoleExposure } from '../journal/partner-entries.service';
import {
  composeCompanyBalances,
  composeRoleHolds,
  composeVoucherImpact,
  dueDateSourcesOfRole,
  findDroppedRole,
} from './partner-balance.rules';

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

const HIDDEN = { receivable: null, payable: null, unpostedVoucherCount: null };
const asAccountant = [{ companyId: 'c-hl', role: ECompanyRole.Accountant }];
const asRequester = [{ companyId: 'c-hl', role: ECompanyRole.Requester }];

describe('composeCompanyBalances (FIN-03 QT-11.1 b)', () => {
  it('gives the figures to an accountant, the name to another role, one line for the rest', () => {
    const exposures = [exposureAt('c-hl'), exposureAt('c-md'), exposureAt('c-ht')];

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
      {
        company: hoanLong,
        hasBalance: true,
        receivable: 0,
        payable: 44_000_000,
        unpostedVoucherCount: 2,
      },
      { company: mindra, hasBalance: true, ...HIDDEN },
      { company: null, hasBalance: null, ...HIDDEN },
    ]);
  });

  it('is one line for every company the viewer holds no role at', () => {
    expect(
      composeCompanyBalances([exposureAt('c-hl'), exposureAt('c-md')], [hoanLong, mindra], []),
    ).toHaveLength(1);
    expect(composeCompanyBalances([], [hoanLong], [])).toEqual([]);
  });

  it('tells a balance on either side from drafts alone, whoever asks (UC 4.8 1a)', () => {
    const drafts = [exposureAt('c-hl', { payable: 0 })];
    const receivable = [exposureAt('c-hl', { receivable: 30_000_000, payable: 0 })];

    expect(composeCompanyBalances(drafts, [hoanLong], asRequester)).toEqual([
      { company: hoanLong, hasBalance: false, ...HIDDEN },
    ]);
    expect(composeCompanyBalances(drafts, [hoanLong], asAccountant)).toEqual([
      { company: hoanLong, hasBalance: false, receivable: 0, payable: 0, unpostedVoucherCount: 2 },
    ]);
    expect(composeCompanyBalances(receivable, [hoanLong], asRequester)).toEqual([
      { company: hoanLong, hasBalance: true, ...HIDDEN },
    ]);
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

const { Customer, Supplier } = EPartnerRole;

describe('findDroppedRole (FIN-03 UC 4.2 S3c)', () => {
  const both = { isCustomer: true, isSupplier: true };
  const customer = { isCustomer: true, isSupplier: false };
  const supplier = { isCustomer: false, isSupplier: true };

  it('is the role ticked before and not any more, also when the other one is ticked instead', () => {
    expect(findDroppedRole(both, supplier)).toBe(Customer);
    expect(findDroppedRole(both, customer)).toBe(Supplier);
    expect(findDroppedRole(customer, supplier)).toBe(Customer);
  });

  it('is none when the roles stay or one is added', () => {
    expect(findDroppedRole(both, both)).toBeNull();
    expect(findDroppedRole(customer, both)).toBeNull();
  });
});

describe('dueDateSourcesOfRole (FIN-03 QT-26 e, QT-33 a)', () => {
  it('tells the accounts of a role: 131 of a customer, 331 of a supplier', () => {
    expect(dueDateSourcesOfRole(Customer)).toEqual([EAccountDueDateSource.PaymentTermReceivable]);
    expect(dueDateSourcesOfRole(Supplier)).toEqual([EAccountDueDateSource.PaymentTermPayable]);
  });
});

describe('composeRoleHolds (FIN-03 UC 4.2 S3c)', () => {
  const { Balance, Advance, Open, Elsewhere } = EPartnerRoleHold;
  const COMPANIES = [
    { id: 'c-hl', name: 'Công ty CP Hoàn Long', shortName: 'Hoàn Long' },
    { id: 'c-ht', name: 'Hồng Thái', shortName: null },
    { id: 'c-md', name: 'Công ty CP Mindra', shortName: 'Mindra' },
  ];
  const holdAt = (
    companyId: string,
    over: Partial<IPartnerRoleExposure> = {},
  ): IPartnerRoleExposure => ({ companyId, debit: 0, credit: 0, hasDraft: false, ...over });

  it.each([
    [Customer, { debit: 12_000_000 }, Balance, 12_000_000],
    [Customer, { credit: 5_000_000 }, Advance, 5_000_000],
    [Supplier, { credit: 33_000_000 }, Balance, 33_000_000],
    [Supplier, { debit: 20_000_000 }, Advance, 20_000_000],
    // On two accounts, one on each side: what is owed is told.
    [Customer, { debit: 12_000_000, credit: 5_000_000 }, Balance, 12_000_000],
    [Supplier, { debit: 5_000_000, credit: 12_000_000, hasDraft: true }, Balance, 12_000_000],
    [Customer, { hasDraft: true }, Open, null],
  ])('tells an accountant what keeps %s: %o', (role, exposure, code, amount) => {
    expect(composeRoleHolds(role, [holdAt('c-hl', exposure)], COMPANIES, asAccountant)).toEqual([
      { role, code, companyName: 'Hoàn Long', amount },
    ]);
  });

  it('gives no figures to another role, and one line for the companies the viewer is not of', () => {
    const exposures = [
      holdAt('c-md', { debit: 1 }),
      holdAt('c-ht', { credit: 2 }),
      holdAt('c-hl', { debit: 3 }),
    ];
    const ofRole = { role: Customer, amount: null };

    expect(
      composeRoleHolds(Customer, exposures, COMPANIES, [
        { companyId: 'c-ht', role: ECompanyRole.ChiefAccountant },
        { companyId: 'c-md', role: ECompanyRole.Manager },
      ]),
    ).toEqual([
      { ...ofRole, code: Advance, companyName: 'Hồng Thái', amount: 2 },
      { ...ofRole, code: Open, companyName: 'Mindra' },
      { ...ofRole, code: Elsewhere, companyName: null },
    ]);
    expect(composeRoleHolds(Customer, exposures, COMPANIES, [])).toEqual([
      { ...ofRole, code: Elsewhere, companyName: null },
    ]);
  });
});
