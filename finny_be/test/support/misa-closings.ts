import {
  ICloseMisaPeriodInput,
  IMisaClosingEntry,
  IMisaClosingResult,
  IMisaOpenEntry,
} from '@finny/shared';
import { z } from 'zod';
import { ITestApp } from './app';
import { IClerk } from './journal-books';
import { misaStandingSchema } from './journal-read-schemas';

/** The answers of the routes of "Chốt version MISA" against the contract of @finny/shared. */
export const misaOpenEntriesSchema = z.array(
  z.strictObject({
    id: z.uuid(),
    version: z.number().int().nonnegative(),
    originalChanges: z.number().int().nonnegative(),
    entryNumber: z.string(),
    postingDate: z.iso.date(),
    description: z.string(),
    totalAmount: z.number().int(),
    standing: misaStandingSchema,
  }) satisfies z.ZodType<IMisaOpenEntry>,
);

export const misaClosingResultSchema = z.strictObject({
  periodId: z.uuid(),
  closedCount: z.number().int().positive(),
  leftOpenCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IMisaClosingResult>;

/** What the dialog sends back of its list, with "Để lại" ticked for `leftOpenIds`. */
export const closingOf = (
  list: readonly IMisaOpenEntry[],
  leftOpenIds: readonly string[] = [],
): IMisaClosingEntry[] =>
  list.map(({ id, version, originalChanges }) => ({
    id,
    version,
    originalChanges,
    isLeftOpen: leftOpenIds.includes(id),
  }));

/** The routes of the closing, as `clerk` calls them. */
export const misaClosingApi = (app: ITestApp, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  const listOpen = (periodId: string) =>
    app.api.get(`/misa-closings/open-entries?periodId=${periodId}`, asClerk);
  const close = (body: ICloseMisaPeriodInput) =>
    app.api.post('/misa-closings', { ...asClerk, body });
  const readOpen = async (periodId: string): Promise<IMisaOpenEntry[]> => {
    const reply = await listOpen(periodId);
    if (reply.status !== 200) {
      throw new Error(`the open entries answered ${reply.status}: ${JSON.stringify(reply.body)}`);
    }
    return misaOpenEntriesSchema.parse(reply.data);
  };
  return {
    listOpen,
    close,
    readOpen,
    /** Closes the open entries of a period but those left open. */
    closePeriod: async (
      periodId: string,
      leftOpenIds: readonly string[] = [],
    ): Promise<IMisaClosingResult> => {
      const entries = closingOf(await readOpen(periodId), leftOpenIds);
      const reply = await close({ periodId, entries });
      if (reply.status !== 200) {
        throw new Error(`not closed (${reply.status}): ${JSON.stringify(reply.body)}`);
      }
      return misaClosingResultSchema.parse(reply.data);
    },
  };
};
