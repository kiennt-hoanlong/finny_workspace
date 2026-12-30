import { EApiErrorCode } from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { ITestApp } from './app';

/** What the refusal of an entry changed since the page read it has to say, from its own row. */
interface IChangeRefusal {
  code: EApiErrorCode;
  mentions: string[];
}

/** The refusal when the caller made the last change of entry `id`, elsewhere (MSG-CHUNG-03). */
export const readChangeByCaller = async (app: ITestApp, id: string): Promise<IChangeRefusal> => {
  const { entryNumber, updatedAt } = await app.prisma.journalEntry.findUniqueOrThrow({
    where: { id },
    select: { entryNumber: true, updatedAt: true },
  });
  return {
    code: EApiErrorCode.JournalEntryChangedByYou,
    mentions: [entryNumber ?? '', updatedAt.toISOString()],
  };
};

/** The same when someone else made it, by `role`: '' when that is not told (MSG-CHUNG-02). */
export const readChangeByOther = async (
  app: ITestApp,
  id: string,
  role: CompanyRole | '',
): Promise<IChangeRefusal> => {
  const { entryNumber, updatedAt, updatedBy } = await app.prisma.journalEntry.findUniqueOrThrow({
    where: { id },
    select: { entryNumber: true, updatedAt: true, updatedBy: { select: { name: true } } },
  });
  return {
    code: EApiErrorCode.JournalEntryChanged,
    mentions: [entryNumber ?? '', updatedBy.name, role, updatedAt.toISOString()],
  };
};
