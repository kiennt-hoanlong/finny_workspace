/**
 * The attributes of the seeded accounts the reports read, written out from the BA's file of
 * 23/12/2026: what `node dist/seed-update.js` sets, and what the rules of UC 4.5 are checked with.
 */
import { EAccountDueDateSource, EAccountTermSplit, EBalanceNature } from '@finny/shared';
import type { TReportAttributes } from '../modules/accounts/account.rules';

const { Split, SplitWithCashEquivalent } = EAccountTermSplit;
const {
  PaymentTermReceivable,
  PaymentTermPayable,
  PaymentTermManual,
  AllocationSchedule,
  LoanRepaymentSchedule,
  TermDepositList,
} = EAccountDueDateSource;

export const DEFAULT_ATTRIBUTES: TReportAttributes = {
  termSplit: EAccountTermSplit.None,
  balanceBySubAccount: false,
  dueDateSource: null,
};

const split = (
  dueDateSource: EAccountDueDateSource,
  termSplit: EAccountTermSplit = Split,
): TReportAttributes => ({ termSplit, balanceBySubAccount: false, dueDateSource });

const BY_SUB_ACCOUNT: TReportAttributes = { ...DEFAULT_ATTRIBUTES, balanceBySubAccount: true };

/** The 33 accounts that differ from the default: 15 split by term, 18 read per sub-account. */
export const SEEDED_ATTRIBUTES: Readonly<Record<string, TReportAttributes>> = {
  '1281': split(TermDepositList, SplitWithCashEquivalent),
  '1282': split(PaymentTermManual),
  '1283': split(LoanRepaymentSchedule),
  '1288': split(PaymentTermManual, SplitWithCashEquivalent),
  '131': split(PaymentTermReceivable),
  '1388': split(PaymentTermManual),
  '242': split(AllocationSchedule),
  '244': split(PaymentTermManual),
  '331': split(PaymentTermPayable),
  '3387': split(AllocationSchedule),
  '3388': split(PaymentTermManual),
  '341': split(LoanRepaymentSchedule),
  '3411': split(LoanRepaymentSchedule),
  '3412': split(LoanRepaymentSchedule),
  '344': split(PaymentTermManual),
  ...Object.fromEntries(
    [
      ...['333', '3331', '33311', '33312', '3332', '3333', '3334', '3335', '3336', '3337'],
      ...['3338', '33381', '33382', '3339'],
      ...['3382', '3383', '3384', '3386'],
    ].map((code) => [code, BY_SUB_ACCOUNT]),
  ),
};

/** The four accounts that no longer hold both balances. */
export const SEEDED_NATURES: Readonly<Record<string, EBalanceNature>> = {
  '1381': EBalanceNature.Debit,
  '1383': EBalanceNature.Debit,
  '3381': EBalanceNature.Credit,
  '3387': EBalanceNature.Credit,
};
