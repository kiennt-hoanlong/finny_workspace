import { EAuditAction, EAuditModule, EAuditObjectType, EAuditSource } from '@finny/shared';
import { z } from 'zod';
import { composeSystemAuditContext } from '../../src/common/decorators/audit-context.decorator';
import { AuditLogService } from '../../src/modules/audit-log/audit-log.service';
import { ITestApp } from './app';
import { recordHistoryPageSchema } from './schemas';

/** As many changes as the screens add at a time (FIN-21 UC-03, A1). */
const PAGE_SIZE = 20;

interface IHistoryRecord {
  objectType: EAuditObjectType;
  objectId: string;
  module: EAuditModule;
  /** The field that holds the name of this kind of record. */
  nameKey: 'name' | 'fullName';
}

type THistoryPage = z.infer<typeof recordHistoryPageSchema>;

const rename = (
  app: ITestApp,
  { nameKey, ...record }: IHistoryRecord,
  from: number,
  to: number,
): Promise<void> =>
  app.prisma.$transaction(async (tx) => {
    const log = app.get(AuditLogService);
    const context = composeSystemAuditContext(EAuditSource.AdminCommand);
    for (let index = from; index <= to; index += 1) {
      await log.record(tx, context, {
        ...record,
        action: EAuditAction.Update,
        companyId: null,
        before: { [nameKey]: `Tên ${index - 1}` },
        after: { [nameKey]: `Tên ${index}` },
      });
    }
  });

/**
 * Brings the history of a record to 45 changes, then reads it as "Xem thêm" does while someone
 * renames the record once more: 20, 20 and 5, nothing twice and nothing skipped.
 */
export const expectHistoryInTwenties = async (
  app: ITestApp,
  record: IHistoryRecord,
  read: (query: string) => Promise<unknown>,
): Promise<void> => {
  const pageOf = async (query: string): Promise<THistoryPage> =>
    recordHistoryPageSchema.parse(await read(query));
  const { total } = (await pageOf('')).meta;
  await rename(app, record, total + 1, 45);

  const first = await pageOf(`?page=1&limit=${PAGE_SIZE}`);
  await rename(app, record, 46, 46);
  const upTo = first.data[0]?.id ?? '';
  const second = await pageOf(`?page=2&limit=${PAGE_SIZE}&upTo=${upTo}`);
  const third = await pageOf(`?page=3&limit=${PAGE_SIZE}&upTo=${upTo}`);

  const pages = [first, second, third];
  expect(pages.map(({ data }) => data.length)).toEqual([20, 20, 5]);
  expect(pages.every(({ meta }) => meta.total === 45 && meta.totalPages === 3)).toBe(true);
  const rows = pages.flatMap(({ data }) => data);
  expect(new Set(rows.map(({ id }) => id)).size).toBe(45);
  expect(rows.slice(0, 45 - total).map(({ after }) => after)).toEqual(
    Array.from({ length: 45 - total }, (_, index) => `Tên ${45 - index}`),
  );
  // Opened again, the history has the last change too.
  expect((await pageOf(`?page=1&limit=${PAGE_SIZE}`)).data[0]?.after).toBe('Tên 46');
};
