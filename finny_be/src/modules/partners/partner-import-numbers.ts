import {
  EPartnerDuplicateSignal,
  EPartnerImportColumn,
  EPartnerKind,
  maskPartnerNumber,
  normalizeTaxCode,
  parsePartnerImportKind,
  TPartnerImportCells,
} from '@finny/shared';
import { Prisma } from '@prisma/client';

/** The numbers an organization has too, and the signal by which each matches a partner (QT-21). */
const SHARED_NUMBERS = [
  { column: EPartnerImportColumn.TaxCode, signal: EPartnerDuplicateSignal.TaxCode },
  { column: EPartnerImportColumn.BankAccountNo, signal: EPartnerDuplicateSignal.BankAccount },
] as const;

const isOrganization = (cells: TPartnerImportCells): boolean =>
  parsePartnerImportKind(cells[EPartnerImportColumn.Kind]) === EPartnerKind.Organization;

/**
 * The forms the directory may hold a number in: trimmed and in upper case, and of letters and digits
 * alone. One typed in groups ("0021 0009 87654") makes no account, but still reads as a person's.
 */
const formsOf = (text: string): string[] => {
  const stored = normalizeTaxCode(text);
  return [stored, stored.replace(/[^0-9A-Z]/g, '')].filter((form) => form !== '');
};

/**
 * The tax codes and accounts in the rows of organizations that are a person's of the directory: an ID
 * number, or the tax code or an account of an individual, whichever of the two columns it is in.
 * Looked for by the number, as a row that ended before the duplicates were searched names nobody it
 * matches.
 */
export const findPersonalNumbers = async (
  db: Prisma.TransactionClient,
  rows: readonly TPartnerImportCells[],
): Promise<Set<string>> => {
  const typed = rows
    .filter(isOrganization)
    .flatMap((cells) => SHARED_NUMBERS.flatMap(({ column }) => formsOf(cells[column] ?? '')));
  if (typed.length === 0) {
    return new Set();
  }
  // One array a statement: the numbers of an error file are more than the parameters it takes.
  const numbers = [...new Set(typed)];
  const found = await db.$queryRaw<{ number: string }[]>`
    SELECT p."taxCode" AS "number" FROM "partners" p
    WHERE p."kind" = ${EPartnerKind.Individual}::"PartnerKind"
      AND p."taxCode" = ANY(${numbers}::text[])
    UNION
    SELECT p."identityNo" FROM "partners" p
    WHERE p."identityNo" = ANY(${numbers}::text[])
    UNION
    SELECT o."no" FROM "partners" p CROSS JOIN LATERAL unnest(p."otherIdentityNos") AS o("no")
    WHERE o."no" = ANY(${numbers}::text[])
    UNION
    SELECT b."accountNo"
    FROM "partner_bank_accounts" b JOIN "partners" p ON p."id" = b."partnerId"
    WHERE p."kind" = ${EPartnerKind.Individual}::"PartnerKind"
      AND b."accountNo" = ANY(${numbers}::text[])`;
  return new Set(found.map(({ number }) => number));
};

/**
 * QT-34 a: the cells with a person's numbers masked. An ID number always is: only a person has one
 * (table 4.2 field 16). So are the tax code and the account of a row that does not say it is an
 * organization, as it may be a person's. Those of an organization show as typed (d), but the ones a
 * person has too: in `personalNumbers`, or what a partner the row matched was found by
 * (`individualSignals`), though that person was deleted or merged since.
 */
export const maskPersonalNumbers = (
  cells: TPartnerImportCells,
  personalNumbers: ReadonlySet<string>,
  individualSignals: ReadonlySet<EPartnerDuplicateSignal>,
): TPartnerImportCells => {
  const personal: EPartnerImportColumn[] = [EPartnerImportColumn.IdentityNo];
  for (const { column, signal } of SHARED_NUMBERS) {
    const isShared =
      individualSignals.has(signal) ||
      formsOf(cells[column] ?? '').some((form) => personalNumbers.has(form));
    if (isShared || !isOrganization(cells)) {
      personal.push(column);
    }
  }
  const masked = { ...cells };
  for (const column of personal) {
    const text = masked[column];
    if (text !== undefined) {
      masked[column] = maskPartnerNumber(text);
    }
  }
  return masked;
};
