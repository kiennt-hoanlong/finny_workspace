import { randomUUID } from 'node:crypto';
import {
  EMisaChoiceStatus,
  EMisaExportBlockerCode,
  EMisaExportNoticeCode,
  EMisaTransferMode,
  IMisaExport,
  IMisaExportBlocker,
  IMisaExportCheck,
  IMisaExportInput,
  IMisaNewPartners,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { Account, MisaMappingRule, Prisma } from '@prisma/client';
import readXlsxFile from 'read-excel-file/node';
import { z } from 'zod';
import { toDateColumn } from '../../src/database/date-column';
import { ITestApp } from './app';
import { IClerk } from './journal-books';

/** The answers of the routes against the contract of @finny/shared, as strict objects. */
export const misaNewPartnersSchema = z.strictObject({
  hasNewPartners: z.boolean(),
}) satisfies z.ZodType<IMisaNewPartners>;

const blockerSchema = z.strictObject({
  code: z.enum(EMisaExportBlockerCode),
  accountCode: z.string().nullable(),
  postingDate: z.iso.date().nullable(),
}) satisfies z.ZodType<IMisaExportBlocker>;

export const misaExportCheckSchema = z.strictObject({
  entryCount: z.number().int().nonnegative(),
  lineCount: z.number().int().nonnegative(),
  blockers: z.array(blockerSchema),
  notices: z.array(z.strictObject({ code: z.enum(EMisaExportNoticeCode) })),
}) satisfies z.ZodType<IMisaExportCheck>;

export const misaExportSchema = z.strictObject({
  id: z.uuid(),
  exportNo: z.number().int().positive(),
  periodId: z.uuid(),
  onlyNew: z.boolean(),
  entryCount: z.number().int().positive(),
  lineCount: z.number().int().positive(),
  manualEntryCount: z.number().int().nonnegative(),
  fileName: z.string(),
  exportedBy: z.strictObject({ id: z.uuid(), name: z.string() }),
  exportedAt: z.iso.datetime(),
}) satisfies z.ZodType<IMisaExport>;

/** The body of `MISA_EXPORT_BLOCKED`. */
export const misaBlockedSchema = z.looseObject({
  code: z.string(),
  details: z.array(blockerSchema),
});

/** The accounts of MISA survive the reset: those of the tests are named to be found again. */
const MISA_ACCOUNT_NAME = 'Tài khoản MISA của test';

export const dropMisaAccounts = async (app: ITestApp): Promise<void> => {
  await app.prisma.misaAccount.deleteMany({ where: { name: MISA_ACCOUNT_NAME } });
};

/** A settled default rule, shared by the group; `misaCode: null` is "Không chuyển". */
export const addMisaRule = async (
  app: ITestApp,
  account: Account,
  misaCode: string | null,
  over: Partial<Prisma.MisaMappingRuleUncheckedCreateInput> = {},
): Promise<MisaMappingRule> => {
  const misaAccount =
    misaCode === null
      ? null
      : await app.prisma.misaAccount.upsert({
          where: { code: misaCode },
          update: {},
          create: { code: misaCode, name: MISA_ACCOUNT_NAME },
        });
  return app.prisma.misaMappingRule.create({
    data: {
      accountId: account.id,
      transferMode:
        misaAccount === null ? EMisaTransferMode.NoTransfer : EMisaTransferMode.Transfer,
      misaAccountId: misaAccount?.id ?? null,
      choiceStatus: EMisaChoiceStatus.UsingSuggestion,
      effectiveFrom: toDateColumn('2025-01-01'),
      isDefault: true,
      ...over,
    },
  });
};

/** The routes of the export, as `clerk` calls them. */
export const misaApi = (app: ITestApp, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  const download = (id: string): Promise<Response> =>
    fetch(`${app.baseUrl}/misa-exports/${id}/file`, {
      headers: {
        Authorization: `Bearer ${clerk.token}`,
        [WORKING_COMPANY_HEADER]: clerk.companyId,
      },
    });
  return {
    findNewPartners: (periodId: string) =>
      app.api.get(`/misa-exports/new-partners?periodId=${periodId}`, asClerk),
    check: (input: IMisaExportInput) =>
      app.api.post('/misa-exports/check', { ...asClerk, body: input }),
    create: (input: IMisaExportInput, key: string = randomUUID()) =>
      app.api.post('/misa-exports', {
        ...asClerk,
        body: input,
        headers: { 'Idempotency-Key': key },
      }),
    list: (query = '') => app.api.get(`/misa-exports${query}`, asClerk),
    download,
    /** The rows of each sheet, header first, as a program that opens the file reads them. */
    readFile: async (id: string) => {
      const response = await download(id);
      if (response.status !== 200) {
        throw new Error(`the file of export ${id} answered ${response.status}`);
      }
      const sheets = await readXlsxFile(Buffer.from(await response.arrayBuffer()));
      return sheets.map(({ sheet, data }) => ({
        sheet,
        header: data[0] ?? [],
        rows: data.slice(1),
      }));
    },
  };
};
