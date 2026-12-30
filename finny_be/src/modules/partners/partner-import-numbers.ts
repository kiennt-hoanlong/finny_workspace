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
 * The forms the directory may hold a number in: trimmed and in upper case, then without what was
 * typed around or between its digits ("0021 0009 87654", "STK 0021000987654"), and each of several
 * in one cell. Such a cell makes no account, but still reads as a person's.
 */
const formsOf = (text: string): string[] => {
  const stored = normalizeTaxCode(text);
  const parts = stored.split(/[^0-9A-Z]+/);
  return [stored, ...parts, parts.join(''), stored.replace(/\D/g, '')].filter(
    (form) => form !== '',
  );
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
  // One array: the numbers of an error file are more than the parameters a statement takes. Joined
  // to, so that each partner is not compared with every one of them.
  const numbers = [...new Set(typed)];
  const found = await db.$queryRaw<{ number: string }[]>`
    WITH t("number") AS (SELECT unnest(${numbers}::text[]))
    SELECT t."number"
    FROM t JOIN "partners" p ON p."taxCode" = t."number"
    WHERE p."kind" = ${EPartnerKind.Individual}::"PartnerKind"
    UNION
    SELECT t."number"
    FROM t JOIN "partners" p ON p."identityNo" = t."number"
    UNION
    SELECT t."number"
    FROM "partners" p CROSS JOIN LATERAL unnest(p."otherIdentityNos") AS o("no")
      JOIN t ON t."number" = o."no"
    UNION
    SELECT t."number"
    FROM t JOIN "partner_bank_accounts" b ON b."accountNo" = t."number"
      JOIN "partners" p ON p."id" = b."partnerId"
    WHERE p."kind" = ${EPartnerKind.Individual}::"PartnerKind"`;
  return new Set(found.map(({ number }) => number));
};

/**
 * QT-34 a: the cells with a person's numbers masked. An ID number always is: only a person has one
 * (table 4.2 field 16). So are the tax code and the account of a row that does not say it is an
 * organization, as it may be a person's. Those of an organization show as typed (d), but the ones a
 * person has too: in `personalNumbers`, or what a partner the row matched was found by
 * (`individualSignals`), though that person was deleted or merged since. Only a row that waited for a
 * choice keeps whom it matched: in one that ended on its own, a number shows again once the
 * directory has it no more.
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
