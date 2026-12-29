import { EAccountBalanceLeft } from '@finny/shared';
import { IAccountRemainder } from '../journal/catalogue-usage.service';

/** What is left on an account at one company, and for whom or in what currency. */
export interface IAccountLeft {
  code: EAccountBalanceLeft;
  companyId: string;
  /** Debit is positive; in dong, or in `currencyCode` for `CURRENCY`. */
  amount: number;
  partnerId: string | null;
  employeeId: string | null;
  currencyCode: string | null;
}

/**
 * The books keep amounts to the hundredth: added as whole hundredths, 0,1 + 0,2 - 0,3 is 0. Apart
 * from the whole dong: 15 digits of them and two decimals are more than a number holds.
 */
const sum = (amounts: readonly number[]): number => {
  const dong = amounts.reduce((total, amount) => total + Math.trunc(amount), 0);
  const hundredths = amounts.reduce((total, amount) => total + Math.round((amount % 1) * 100), 0);
  return dong + hundredths / 100;
};

const groupBy = (
  rows: readonly IAccountRemainder[],
  keyOf: (row: IAccountRemainder) => string,
): [IAccountRemainder, ...IAccountRemainder[]][] => {
  const groups = new Map<string, [IAccountRemainder, ...IAccountRemainder[]]>();
  rows.forEach((row) => {
    const group = groups.get(keyOf(row));
    if (group) {
      group.push(row);
    } else {
      groups.set(keyOf(row), [row]);
    }
  });
  return [...groups.values()];
};

/** The largest amount first, a debit before a credit of as much. */
const byAmount = (a: { amount: number }, b: { amount: number }): number =>
  Math.abs(b.amount) - Math.abs(a.amount) || b.amount - a.amount;

/** What is left at one company: in dong, else for a party, else in a currency; `null` for nothing. */
const findLeft = (rows: [IAccountRemainder, ...IAccountRemainder[]]): IAccountLeft | null => {
  const nobody = { partnerId: null, employeeId: null, currencyCode: null };
  const [{ companyId }] = rows;
  const total = sum(rows.map(({ balance }) => balance));
  if (total !== 0) {
    return { code: EAccountBalanceLeft.Total, companyId, amount: total, ...nobody };
  }
  const [party] = groupBy(rows, (row) => `${row.partnerId ?? ''}|${row.employeeId ?? ''}`)
    .map((group) => ({ row: group[0], amount: sum(group.map(({ balance }) => balance)) }))
    .filter(({ row, amount }) => amount !== 0 && (row.partnerId ?? row.employeeId) !== null)
    .sort(byAmount);
  if (party) {
    const { partnerId, employeeId } = party.row;
    const { amount } = party;
    return { ...nobody, code: EAccountBalanceLeft.Party, companyId, amount, partnerId, employeeId };
  }
  const [foreign] = groupBy(rows, (row) => row.currencyCode)
    .map((group) => {
      const inAll = sum(group.map(({ foreignBalance }) => foreignBalance));
      // Settled in all while two parties owe one another: what one of them has.
      const [ofOne] = group
        .map(({ foreignBalance }) => ({ amount: foreignBalance }))
        .sort(byAmount);
      return { currencyCode: group[0].currencyCode, amount: inAll || (ofOne?.amount ?? 0) };
    })
    .filter(({ amount }) => amount !== 0)
    .sort((a, b) => (a.currencyCode < b.currencyCode ? -1 : 1));
  return foreign ? { ...nobody, code: EAccountBalanceLeft.Currency, companyId, ...foreign } : null;
};

/**
 * UC 4.2 nhánh 1a (QT-10): what keeps an account in use, one thing: at the working company first,
 * then at one the user views, by the order of `companyIds`, then at any other.
 */
export const findAccountLeft = (
  remainders: readonly IAccountRemainder[],
  workingCompanyId: string,
  companyIds: readonly string[],
  visibleCompanyIds: ReadonlySet<string>,
): IAccountLeft | null => {
  const left = groupBy(remainders, (row) => row.companyId)
    .map(findLeft)
    .filter((found) => found !== null)
    .sort((a, b) => companyIds.indexOf(a.companyId) - companyIds.indexOf(b.companyId));
  const here = left.find(({ companyId }) => companyId === workingCompanyId);
  if (here) {
    return here;
  }
  const seen = left.find(({ companyId }) => visibleCompanyIds.has(companyId));
  const [other] = left;
  if (seen) {
    return { ...seen, code: EAccountBalanceLeft.OtherCompany };
  }
  return other ? { ...other, code: EAccountBalanceLeft.HiddenCompany } : null;
};
