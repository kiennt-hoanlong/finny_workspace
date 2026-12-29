import { randomUUID } from 'node:crypto';
import {
  EMisaEntryAction,
  IEditMisaEntryInput,
  IJournalAttachmentInput,
  IJournalEntry,
  IJournalEntryInput,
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

/** The lines of an entry as a form sends them back. */
const linesOf = ({ lines }: Pick<IJournalEntry, 'lines'>): IJournalEntryLineInput[] =>
  lines.map((line) => ({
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

const attachmentsOf = ({
  attachments,
}: Pick<IJournalEntry, 'attachments'>): IJournalAttachmentInput[] =>
  attachments.map(({ storedFileId, purpose, fileCategory, note }) => ({
    storedFileId,
    purpose,
    fileCategory,
    note,
  }));

/** The form of an edit, filled with what the MISA version holds, then changed. */
export const editOf = (
  detail: IMisaEntryDetail,
  over: Partial<TMisaEntryInput> = {},
): IEditMisaEntryInput => {
  const { entry } = detail;
  return {
    ...readOf(detail),
    entry: {
      postingDate: entry.postingDate,
      documentDate: entry.documentDate,
      documentTypeId: entry.documentType?.id ?? null,
      documentNumber: entry.documentNumber,
      description: entry.description,
      currencyCode: entry.currencyCode,
      inputMode: entry.inputMode,
      lines: linesOf(entry),
      attachments: attachmentsOf(entry),
      ...over,
    },
  };
};

/** What moves the original of an entry (UC 4.5, 4.6), as `clerk` sends it on the entry as it is. */
export const originalApi = (app: ITestApp, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  const read = async (id: string) =>
    journalEntryDetailSchema.parse((await app.api.get(`/journal-entries/${id}`, asClerk)).data);
  const send = async (id: string, path: string, body: object): Promise<void> => {
    const { version } = await read(id);
    const reply = await app.api.post(`/journal-entries/${id}/${path}`, {
      ...asClerk,
      body: { version, ...body },
      headers: { 'Idempotency-Key': randomUUID() },
    });
    if (reply.status >= 300) {
      throw new Error(`${path} answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
  };
  return {
    read,
    amend: async (id: string, over: Partial<IJournalEntryInput>): Promise<void> => {
      const entry = await read(id);
      await send(id, 'amend', {
        reason: 'Sai nội dung',
        entry: {
          postingDate: entry.postingDate,
          documentDate: entry.documentDate,
          description: entry.description,
          currencyCode: entry.currencyCode,
          exchangeRate: entry.exchangeRate,
          templateId: null,
          inputMode: entry.inputMode,
          lines: linesOf(entry),
          attachments: attachmentsOf(entry),
          cashFlowOverrides: [],
          ...over,
        },
      });
    },
    cancel: (id: string): Promise<void> => send(id, 'cancel', { reason: 'Ghi trùng' }),
    /** On 05/02/2027. `basisFileId`: the document the reversal is founded on. */
    reverse: (id: string, basisFileId: string): Promise<void> =>
      send(id, 'reversal', {
        postingDate: '2027-02-05',
        reversalBasis: 'Biên bản đối chiếu công nợ số 12',
        basisFileIds: [basisFileId],
      }),
  };
};
