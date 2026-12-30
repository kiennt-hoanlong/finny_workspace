import {
  EEntrySide,
  ELedgerPartyKind,
  IAccountLedger,
  IAccountLedgerPrint,
  IBalanceRowFigures,
  ILedgerRange,
  IPartyBalances,
  IPartyBalancesPrint,
  ITrialBalance,
  ITrialBalancePrint,
} from '@finny/shared';
import { z } from 'zod';
import { misaStandingSchema, printHeadShape } from './journal-read-schemas';
import { codedRefSchema } from './schemas';

/**
 * The answers of the ledger and of the balance tables (FIN-13 G5), as the schemas of
 * `finny_fe/src/features/ledger/schemas.ts` parse them, with strict objects: a field the backend
 * adds or drops on one side only fails here.
 */
const daySchema = z.iso.date();
const dongSchema = z.number().int().nonnegative();
const decimalSchema = z.string().regex(/^\d+(\.\d+)?$/);
const sidedAmountSchema = z.strictObject({ side: z.enum(EEntrySide), amount: dongSchema });
const dayRangeSchema = z.strictObject({ from: daySchema, to: daySchema });

const rangeSchema = dayRangeSchema.extend({
  startsPeriod: z.boolean(),
  endsPeriod: z.boolean(),
  isFirstPeriod: z.boolean(),
  previousRange: dayRangeSchema.nullable(),
}) satisfies z.ZodType<ILedgerRange>;

const accountSchema = codedRefSchema.extend({
  tracksParty: z.boolean(),
  tracksForeignCurrency: z.boolean(),
});
const partySchema = codedRefSchema.extend({ kind: z.enum(ELedgerPartyKind) });

export const accountLedgerSchema = z.strictObject({
  account: accountSchema,
  party: partySchema.nullable(),
  fundSource: codedRefSchema.nullable(),
  range: rangeSchema,
  openingBalance: sidedAmountSchema.nullable(),
  lines: z.array(
    z.strictObject({
      id: z.uuid(),
      entry: z.strictObject({
        id: z.uuid(),
        entryNumber: z.string().min(1),
        documentNumber: z.string().nullable(),
      }),
      postingDate: daySchema,
      description: z.string().nullable(),
      contraAccountText: z.string(),
      debit: dongSchema,
      credit: dongSchema,
      balance: sidedAmountSchema.nullable(),
      partner: codedRefSchema.extend({ postedCode: z.string() }).nullable(),
      employee: codedRefSchema.nullable(),
      foreign: z
        .strictObject({
          currencyCode: z.string(),
          amount: decimalSchema,
          exchangeRate: decimalSchema.nullable(),
        })
        .nullable(),
      payrollMasked: z.boolean(),
      misa: misaStandingSchema.nullable(),
    }),
  ),
  lineCount: z.number().int().nonnegative(),
  totalDebit: dongSchema,
  totalCredit: dongSchema,
  closingBalance: sidedAmountSchema.nullable(),
  includesHiddenPay: z.boolean(),
}) satisfies z.ZodType<IAccountLedger>;

export const accountLedgerPrintSchema = z.strictObject({
  ...printHeadShape,
  ledger: accountLedgerSchema,
  filters: z.strictObject({
    partner: codedRefSchema.nullable(),
    employee: codedRefSchema.nullable(),
    department: codedRefSchema.nullable(),
    project: codedRefSchema.nullable(),
    expenseItem: codedRefSchema.nullable(),
    fundSource: codedRefSchema.nullable(),
  }),
  hasOpenPeriod: z.boolean(),
}) satisfies z.ZodType<IAccountLedgerPrint>;

const sixOf = <TFigure extends z.ZodType>(figure: TFigure) => ({
  openingDebit: figure,
  openingCredit: figure,
  periodDebit: figure,
  periodCredit: figure,
  closingDebit: figure,
  closingCredit: figure,
});

const rowFiguresSchema = z.strictObject({
  ...sixOf(dongSchema),
  foreign: z.strictObject(sixOf(decimalSchema)).nullable(),
}) satisfies z.ZodType<IBalanceRowFigures>;

export const trialBalanceSchema = z.strictObject({
  range: rangeSchema,
  rows: z.array(
    rowFiguresSchema.extend({
      account: codedRefSchema,
      parentId: z.uuid().nullable(),
      level: z.number().int().positive(),
      tracksParty: z.boolean(),
    }),
  ),
  total: rowFiguresSchema,
}) satisfies z.ZodType<ITrialBalance>;

export const partyBalancesSchema = z.strictObject({
  account: accountSchema,
  range: rangeSchema,
  rows: z.array(
    rowFiguresSchema.extend({ party: partySchema.nullable(), payrollMasked: z.boolean() }),
  ),
  total: rowFiguresSchema,
}) satisfies z.ZodType<IPartyBalances>;

export const trialBalancePrintSchema = z.strictObject({
  ...printHeadShape,
  balance: trialBalanceSchema,
  hasOpenPeriod: z.boolean(),
}) satisfies z.ZodType<ITrialBalancePrint>;

export const partyBalancesPrintSchema = z.strictObject({
  ...printHeadShape,
  balances: partyBalancesSchema,
  hasOpenPeriod: z.boolean(),
}) satisfies z.ZodType<IPartyBalancesPrint>;
