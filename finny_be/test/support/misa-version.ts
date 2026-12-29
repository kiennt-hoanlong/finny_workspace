import {
  EMisaEntryAction,
  IEditMisaEntryInput,
  IJournalEntryLineInput,
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
  IMisaEntryRead,
  IMisaEntryTaken,
  TMisaEntryInput,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { z } from 'zod';
import { ITestApp } from './app';
import { IClerk } from './journal-books';
import { misaStandingSchema } from './journal-read-schemas';
import { journalEntryDetailSchema, journalEntrySchema } from './journal-schemas';

/** The answers of the routes of the MISA version against the contract of @finny/shared. */
export const misaEntryDetailSchema = z.strictObject({
  version: z.number().int().nonnegative(),
  originalChanges: z.number().int().nonnegative(),
  entry: journalEntryDetailSchema,
  standing: misaStandingSchema,
  original: journalEntrySchema.nullable(),
  allowedActions: z.array(z.enum(EMisaEntryAction)),
}) satisfies z.ZodType<IMisaEntryDetail>;

export const misaEntryTakenSchema = z.strictObject({
  detail: misaEntryDetailSchema.nullable(),
}) satisfies z.ZodType<IMisaEntryTaken>;

export const misaEntryHistorySchema = z.array(
  z.strictObject({
    id: z.string(),
    action: z.enum(EMisaEntryAction),
    actor: z.strictObject({ id: z.uuid(), name: z.string() }).nullable(),
    at: z.iso.datetime(),
  }) satisfies z.ZodType<IMisaEntryHistoryLine>,
);

/** The routes of an entry in the MISA version, as `clerk` calls them. */
export const misaVersionApi = (app: ITestApp, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  const at = (id: string): string => `/journal-entries/${id}/misa-version`;
  return {
    read: (id: string) => app.api.get(at(id), asClerk),
    edit: (id: string, body: IEditMisaEntryInput) => app.api.put(at(id), { ...asClerk, body }),
    keep: (id: string, body: IMisaEntryRead) =>
      app.api.post(`${at(id)}/keep`, { ...asClerk, body }),
    takeOriginal: (id: string, body: IMisaEntryRead) =>
      app.api.post(`${at(id)}/take-original`, { ...asClerk, body }),
    history: (id: string) => app.api.get(`${at(id)}/history`, asClerk),
    openFile: (id: string, attachmentId: string): Promise<Response> =>
      fetch(`${app.baseUrl}${at(id)}/attachments/${attachmentId}/file`, {
        headers: {
          Authorization: `Bearer ${clerk.token}`,
          [WORKING_COMPANY_HEADER]: clerk.companyId,
        },
      }),
  };
};

/** What a page sends back with a write: the entry as it read it. */
export const readOf = ({ version, originalChanges }: IMisaEntryDetail): IMisaEntryRead => ({
  version,
  originalChanges,
});

/** The form of an edit, filled with what the MISA version holds, then changed. */
export const editOf = (
  detail: IMisaEntryDetail,
  over: Partial<TMisaEntryInput> = {},
): IEditMisaEntryInput => {
  const { entry } = detail;
  const lines = entry.lines.map((line): IJournalEntryLineInput => ({
    id: line.id,
    pairNo: line.pairNo,
    accountId: line.account.id,
    debit: line.debit,
    credit: line.credit,
    partnerId: line.partner?.id ?? null,
    employeeId: line.employee?.id ?? null,
    departmentId: line.department?.id ?? null,
    expenseItemId: line.expenseItem?.id ?? null,
    projectId: line.project?.id ?? null,
    projectItemId: line.projectItem?.id ?? null,
    fundSourceId: line.fundSource?.id ?? null,
    dueDate: line.dueDate,
    foreignAmount: line.foreignAmount,
    lineExchangeRate: line.lineExchangeRate,
    rateType: line.rateType,
    rateOverrideReason: line.rateOverrideReason,
    description: line.description,
  }));
  return {
    ...readOf(detail),
    entry: {
      postingDate: entry.postingDate,
      documentDate: entry.documentDate,
      documentTypeId: entry.documentType?.id ?? null,
      documentNumber: entry.documentNumber,
      description: entry.description,
      currencyCode: entry.currencyCode,
      exchangeRate: entry.exchangeRate,
      inputMode: entry.inputMode,
      lines,
      attachments: entry.attachments.map(({ storedFileId, purpose, fileCategory, note }) => ({
        storedFileId,
        purpose,
        fileCategory,
        note,
      })),
      ...over,
    },
  };
};
