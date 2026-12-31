import { ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';
import { z } from 'zod';

import { readIsoDate } from '@mindra-ui';

import type {
  IAuditRecordHistory,
  ICodedRef,
  IPaginationMeta,
  IRecordHistoryEntry,
  IUserRef,
} from '@finny/shared';

/** A record named by its code: a company, a partner, an account... */
export const codedRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICodedRef>;

export const userRefSchema = z.object({
  id: z.string(),
  name: z.string(),
}) satisfies z.ZodType<IUserRef>;

/** A paginated list once the response envelope is unwrapped (see `readResponse`). */
export interface IPaginatedResponse<TItem> {
  items: TItem[];
  meta: IPaginationMeta;
}

/** The `meta` of a list. A list that says more about itself extends it. */
export const paginationMetaSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number(),
}) satisfies z.ZodType<IPaginationMeta>;

/** Schema of a paginated list of `item`. */
export const paginatedSchema = <TItem>(
  item: z.ZodType<TItem>,
): z.ZodType<IPaginatedResponse<TItem>> =>
  z.object({ items: z.array(item), meta: paginationMetaSchema });

/** Schema of a response without a body (204). */
export const emptyResponseSchema = z.null().transform(() => undefined);

const recordHistoryChangeShape = {
  change: z.enum(ERecordHistoryChange),
  field: z.enum(ERecordHistoryField).nullable(),
  before: z.union([z.string(), z.boolean()]).nullable(),
  after: z.union([z.string(), z.boolean()]).nullable(),
  parentName: z.string().nullable(),
  followedCode: z.string().nullable(),
  companyName: z.string().nullable(),
  permissionCode: z.string().nullable(),
};

/** One milestone of a "Lịch sử thay đổi": one audit line that changed data (FIN-21 UC-03). */
export const recordHistoryEntrySchema = z.object({
  id: z.string(),
  occurredAt: z.string(),
  actorName: z.string().nullable(),
  action: z.string(),
  changes: z.array(z.object(recordHistoryChangeShape)),
  comparison: z
    .array(
      z.object({ ...recordHistoryChangeShape, isChanged: z.boolean(), key: z.string().nullable() }),
    )
    .nullable(),
  isValueHidden: z.boolean(),
}) satisfies z.ZodType<IRecordHistoryEntry>;

/** The "Lịch sử thay đổi" of a record (FIN-01 QT-34 e), one page, newest first. */
export const recordHistoryPageSchema = paginatedSchema(recordHistoryEntrySchema);

/** The history of the record of an audit line, as the access log opens it (FIN-21 UC-02 step 6). */
export const auditRecordHistorySchema = z.object({
  objectType: z.string(),
  objectId: z.string(),
  objectLabel: z.string().nullable(),
  isDeleted: z.boolean(),
  items: z.array(recordHistoryEntrySchema),
  meta: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    totalPages: z.number(),
  }),
}) satisfies z.ZodType<IAuditRecordHistory>;

/** MSG-CHUNG-16, the sentence of a date box that holds no real day; it takes `field`, the label. */
export const DATE_INVALID_KEY = 'common:validation.dateInvalid';

/** Whether a date box holds a text that is no real day; an empty box (`null` or `''`) does not. */
export const isUnreadableDay = (value: string | null): boolean =>
  Boolean(value) && readIsoDate(value) === null;

const isDayBoxReadable = (value: string | null): boolean => !isUnreadableDay(value);

/** A date box of a form, as `DateInput` reports it: empty, or a real day. */
export const dayBoxSchema = z.string().nullable().refine(isDayBoxReadable, DATE_INVALID_KEY);

/** The same for a form whose empty box is `''`. */
export const dayTextSchema = z.string().refine(isDayBoxReadable, DATE_INVALID_KEY);

/** Days that narrow a history (`YYYY-MM-DD`, both included); `null` leaves that end open. */
export interface IHistoryRange {
  from: string | null;
  to: string | null;
}

/** The first day comes after the last: a list is then filtered by neither (FIN-01 Bảng 3.8). */
export const isRangeBackwards = ({ from, to }: IHistoryRange): boolean =>
  from !== null && to !== null && from > to;

/** A page of a history. */
export interface IHistoryPage {
  page: number;
  limit: number;
  /** The first row of the first page: what was written since is left out (`IRecordHistoryQuery`). */
  upTo?: string;
}

/** The query of a page of a history route, narrowed to a range of days. */
export const composeHistoryQuery = (
  { from, to }: IHistoryRange,
  { page, limit, upTo }: IHistoryPage,
): string => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const [firstDay, lastDay] = [readIsoDate(from), readIsoDate(to)];
  if (firstDay) params.set('from', firstDay);
  if (lastDay) params.set('to', lastDay);
  if (upTo) params.set('upTo', upTo);
  return params.toString();
};
