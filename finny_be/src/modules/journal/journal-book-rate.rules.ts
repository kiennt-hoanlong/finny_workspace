import { IBookRate } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** Rates and foreign amounts with the decimals of their columns. */
const RATE_DECIMALS = 6;
const FOREIGN_DECIMALS = 2;

/** The lines of one fund source in the books up to a day, added up side by side. */
export interface IFundSourceTotals {
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  foreignDebit: Prisma.Decimal;
  foreignCredit: Prisma.Decimal;
}

/**
 * UC 4.2 step 5: the book rate of a fund source is its balance in dong over its balance in the
 * foreign currency, the moving weighted average FIN-02 starts with: every outflow leaves at the rate
 * of the moment, so only an inflow moves it. "Vietcombank USD còn 2.000 USD, số dư đồng 50.800.000,
 * nên tỷ giá ghi sổ là 25.400". No rate without foreign currency left to take it from.
 */
export const composeBookRate = ({
  debit,
  credit,
  foreignDebit,
  foreignCredit,
}: IFundSourceTotals): IBookRate => {
  const balance = debit.minus(credit);
  const foreignBalance = foreignDebit.minus(foreignCredit);
  return {
    rate: foreignBalance.greaterThan(0)
      ? balance.dividedBy(foreignBalance).toFixed(RATE_DECIMALS)
      : null,
    foreignBalance: foreignBalance.toFixed(FOREIGN_DECIMALS),
    balance: balance.toNumber(),
  };
};
