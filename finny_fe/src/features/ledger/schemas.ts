import { EEntrySide, ELedgerPartyKind } from '@finny/shared';
import { z } from 'zod';

import { bookPrintHeadShape, misaStandingSchema } from '@/features/journal-book';
import { codedRefSchema } from '@/lib';

import type {
  IAccountLedger,
  IAccountLedgerPrint,
  IBalanceRowFigures,
  ILedgerAccount,
  ILedgerDayRange,
  ILedgerLine,
  ILedgerParty,
  ILedgerRange,
  IPartyBalances,
  IPartyBalancesPrint,
  ISidedAmount,
  ITrialBalance,
  ITrialBalancePrint,
} from '@finny/shared';

/** `YYYY-MM-DD`. */
const calendarDaySchema = z.iso.date();
/**
 * Dong: a whole number, never negative. The side of an amount is told apart from its size. Zod's
 * `.int()` stops at 2^53, which ten amounts of 15 digits add up past.
 */
const dongSchema = z.number().nonnegative().refine(Number.isInteger);
/** An amount in a foreign currency, or a rate: a decimal string, so that no digit is lost. */
const decimalSchema = z.string().regex(/^\d+(\.\d+)?$/);

const sidedAmountSchema = z.object({
  side: z.enum(EEntrySide),
  amount: dongSchema,
}) satisfies z.ZodType<ISidedAmount>;

const dayRangeSchema = z.object({
  from: calendarDaySchema,
  to: calendarDaySchema,
}) satisfies z.ZodType<ILedgerDayRange>;

const ledgerRangeSchema = dayRangeSchema.extend({
  startsPeriod: z.boolean(),
  endsPeriod: z.boolean(),
  isFirstPeriod: z.boolean(),
  previousRange: dayRangeSchema.nullable(),
}) satisfies z.ZodType<ILedgerRange>;

const ledgerAccountSchema = codedRefSchema.extend({
  tracksParty: z.boolean(),
  tracksForeignCurrency: z.boolean(),
}) satisfies z.ZodType<ILedgerAccount>;

const ledgerPartySchema = codedRefSchema.extend({
  kind: z.enum(ELedgerPartyKind),
}) satisfies z.ZodType<ILedgerParty>;

const ledgerLineSchema = z.object({
  id: z.string(),
  entry: z.object({
    id: z.string(),
    entryNumber: z.string(),
    documentNumber: z.string().nullable(),
  }),
  postingDate: calendarDaySchema,
  description: z.string().nullable(),
  contraAccountText: z.string(),
  debit: dongSchema,
  credit: dongSchema,
  balance: sidedAmountSchema.nullable(),
  partner: codedRefSchema.extend({ postedCode: z.string() }).nullable(),
  employee: codedRefSchema.nullable(),
  foreign: z
    .object({
      currencyCode: z.string(),
      amount: decimalSchema,
      exchangeRate: decimalSchema.nullable(),
    })
    .nullable(),
  payrollMasked: z.boolean(),
  misa: misaStandingSchema.nullable().default(null),
}) satisfies z.ZodType<ILedgerLine>;

/** 5.1 `GET /ledger/accounts/:accountId`. */
export const accountLedgerSchema = z.object({
  account: ledgerAccountSchema,
  party: ledgerPartySchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  range: ledgerRangeSchema,
  openingBalance: sidedAmountSchema.nullable(),
  lines: z.array(ledgerLineSchema),
  lineCount: z.number().int().nonnegative(),
  totalDebit: dongSchema,
  totalCredit: dongSchema,
  closingBalance: sidedAmountSchema.nullable(),
  // The backend before v0.4.0 does not say it.
  includesHiddenPay: z.boolean().default(false),
}) satisfies z.ZodType<IAccountLedger>;

/** `POST /ledger/accounts/:accountId/prints`. */
export const accountLedgerPrintSchema = z.object({
  ...bookPrintHeadShape,
  ledger: accountLedgerSchema,
  filters: z.object({
    partner: codedRefSchema.nullable(),
    employee: codedRefSchema.nullable(),
    department: codedRefSchema.nullable(),
    project: codedRefSchema.nullable(),
    expenseItem: codedRefSchema.nullable(),
    fundSource: codedRefSchema.nullable(),
  }),
  hasOpenPeriod: z.boolean(),
}) satisfies z.ZodType<IAccountLedgerPrint>;

/** The six figures of a row of a balance table, each read with `figure`. */
const composeSixFigures = <TFigure extends z.ZodType>(figure: TFigure) => ({
  openingDebit: figure,
  openingCredit: figure,
  periodDebit: figure,
  periodCredit: figure,
  closingDebit: figure,
  closingCredit: figure,
});

const balanceRowFiguresSchema = z.object({
  ...composeSixFigures(dongSchema),
  foreign: z.object(composeSixFigures(decimalSchema)).nullable(),
}) satisfies z.ZodType<IBalanceRowFigures>;

/** 5.2 `GET /ledger/trial-balance`. */
export const trialBalanceSchema = z.object({
  range: ledgerRangeSchema,
  rows: z.array(
    balanceRowFiguresSchema.extend({
      account: codedRefSchema,
      parentId: z.string().nullable(),
      level: z.number().int().positive(),
      tracksParty: z.boolean(),
    }),
  ),
  total: balanceRowFiguresSchema,
}) satisfies z.ZodType<ITrialBalance>;

/** 5.3 `GET /ledger/party-balances`. */
export const partyBalancesSchema = z.object({
  account: ledgerAccountSchema,
  range: ledgerRangeSchema,
  rows: z.array(
    balanceRowFiguresSchema.extend({
      party: ledgerPartySchema.nullable(),
      payrollMasked: z.boolean(),
    }),
  ),
  total: balanceRowFiguresSchema,
}) satisfies z.ZodType<IPartyBalances>;

/** `POST /ledger/trial-balance/prints`. */
export const trialBalancePrintSchema = z.object({
  ...bookPrintHeadShape,
  balance: trialBalanceSchema,
  hasOpenPeriod: z.boolean(),
}) satisfies z.ZodType<ITrialBalancePrint>;

/** `POST /ledger/party-balances/prints`. */
export const partyBalancesPrintSchema = z.object({
  ...bookPrintHeadShape,
  balances: partyBalancesSchema,
  hasOpenPeriod: z.boolean(),
}) satisfies z.ZodType<IPartyBalancesPrint>;
