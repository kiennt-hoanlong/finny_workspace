import { IAccountingRegulation } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { calendarDateOfColumn } from '../../common/rules/calendar';
import { TRegulationFields } from './regulation.rules';

export const REGULATION_SELECT = {
  id: true,
  companyId: true,
  documentNo: true,
  issuedOn: true,
  appliesFrom: true,
  topic: true,
  content: true,
  signedFileId: true,
  updatedAt: true,
  signedFile: { select: { id: true, fileName: true, sizeBytes: true } },
  _count: { select: { policyChoices: true } },
  unlockedAccounts: { select: { code: true }, orderBy: { code: 'asc' } },
} satisfies Prisma.AccountingRegulationSelect;

export type TRegulationRow = Prisma.AccountingRegulationGetPayload<{
  select: typeof REGULATION_SELECT;
}>;

/** The typed fields of a stored regulation, as the rules compare them with a new input. */
export const fieldsOfRegulation = (
  row: Pick<TRegulationRow, 'documentNo' | 'issuedOn' | 'appliesFrom' | 'topic' | 'content'>,
): TRegulationFields => ({
  documentNo: row.documentNo,
  issuedOn: calendarDateOfColumn(row.issuedOn),
  appliesFrom: calendarDateOfColumn(row.appliesFrom),
  topic: row.topic,
  content: row.content,
});

export const toRegulationView = (row: TRegulationRow): IAccountingRegulation => ({
  id: row.id,
  ...fieldsOfRegulation(row),
  signedFile: row.signedFile,
  isMissingFile: row.signedFileId === null,
  isReferenced: row._count.policyChoices > 0 || row.unlockedAccounts.length > 0,
  isReferencedByPolicy: row._count.policyChoices > 0,
  unlockedAccountCodes: row.unlockedAccounts.map(({ code }) => code),
  updatedAt: row.updatedAt.toISOString(),
});
