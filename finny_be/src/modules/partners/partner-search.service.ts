import {
  EPartnerCodeChangeStatus,
  EPartnerKind,
  EPartnerMergeSuggestionStatus,
  EPartnerSearchMatchField,
  IPartnerSearchMatch,
  maskPartnerNumber,
  normalizeBankAccountNo,
  normalizeIdentityNo,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { escapeLikePattern } from '../../database/prisma-filters';
import { PrismaService } from '../../database/prisma.service';
import { toPhoneKey } from './partner-match.rules';
import { maskPersonNumber } from './partner.view';

/** The partners some words find, and why each one the row does not explain was found. */
export interface IPartnerSearch {
  /** Every partner found, deleted ones included: the list filters them out with the rest. */
  ids: string[];
  matchesOf(id: string): IPartnerSearchMatch[];
}

interface IFoundRow {
  id: string;
  /** `null`: the code, the name, the short name, an alias or the tax code holds the words. */
  field: EPartnerSearchMatchField | null;
  value: string | null;
  bankName: string | null;
  /** Of the partner found, which says whether a number of it is masked (QT-34 a). */
  kind: EPartnerKind;
}

const FIELD_ORDER: readonly EPartnerSearchMatchField[] = Object.values(EPartnerSearchMatchField);

/**
 * A person's ID and account numbers show their last 4 characters in the list too (QT-34 a). An ID
 * number is a person's whatever the partner is now.
 */
const showMatched = (
  field: EPartnerSearchMatchField,
  value: string,
  kind: EPartnerKind,
): string => {
  if (field === EPartnerSearchMatchField.IdentityNo) {
    return maskPartnerNumber(value);
  }
  return field === EPartnerSearchMatchField.BankAccount ? maskPersonNumber(kind, value) : value;
};

const containing = (words: string): string => `%${escapeLikePattern(words)}%`;

const isSameMatch = (first: IPartnerSearchMatch, second: IPartnerSearchMatch): boolean =>
  first.field === second.field &&
  first.value === second.value &&
  first.bankName === second.bankName;

const byFieldThenValue = (first: IPartnerSearchMatch, second: IPartnerSearchMatch): number =>
  FIELD_ORDER.indexOf(first.field) - FIELD_ORDER.indexOf(second.field) ||
  first.value.localeCompare(second.value);

/**
 * FIN-03 UC 4.1 bước 3: the words are looked for anywhere in the code, an old code, the name, the
 * short name, an alias and the tax code, whatever their case and Vietnamese marks. An old code is
 * one the partner had before a code change (3c), one of an Excel row it was chosen for (QT-22 b), or
 * the code of a partner merged into it (3b); a merged partner always points at the partner that kept
 * it, never at another merged one. Whoever may edit partners also finds them by an ID number, an
 * account number (of an account in use or not), a phone and an email. A partner found only by an old
 * code or one of these comes with what matched, so the list can say why it is there. A code the
 * partner kept took over from the one merged into it, its present code or an old one, finds the
 * partner kept alone (QT-01), but in the list of the merged ones (4a).
 */
@Injectable()
export class PartnerSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async find(
    words: string,
    { withPrivateFields, amongMerged }: { withPrivateFields: boolean; amongMerged: boolean },
  ): Promise<IPartnerSearch> {
    const unlessTakenOver = (code: Prisma.Sql): Prisma.Sql =>
      amongMerged ? Prisma.empty : notTakenOver(code);
    const rows = await this.prisma.$queryRaw<IFoundRow[]>`
      WITH "needle" AS (SELECT fold_search_text(${containing(words)}) AS "pattern")
      SELECT p."id", NULL::text AS "field", NULL::text AS "value", NULL::text AS "bankName", p."kind"
      FROM "partners" p, "needle" n
      WHERE (
          fold_search_text(p."code") LIKE n."pattern"
          ${unlessTakenOver(Prisma.sql`p."code"`)}
        )
        OR fold_search_text(p."name") LIKE n."pattern"
        OR fold_search_text(p."shortName") LIKE n."pattern"
        OR fold_search_text(p."taxCode") LIKE n."pattern"
        OR EXISTS (
          SELECT 1 FROM "partner_aliases" a
          WHERE a."partnerId" = p."id" AND fold_search_text(a."name") LIKE n."pattern"
        )
      UNION ALL
      SELECT p."id", ${EPartnerSearchMatchField.OldCode}, c."oldCode", NULL, p."kind"
      FROM "partner_code_changes" c JOIN "partners" p ON p."id" = c."partnerId", "needle" n
      WHERE c."status" = ${EPartnerCodeChangeStatus.Approved}::"PartnerCodeChangeStatus"
        AND fold_search_text(c."oldCode") LIKE n."pattern"
        ${unlessTakenOver(Prisma.sql`c."oldCode"`)}
      UNION ALL
      SELECT p."id", ${EPartnerSearchMatchField.OldCode}, i."code", NULL, p."kind"
      FROM "partner_imported_codes" i JOIN "partners" p ON p."id" = i."partnerId", "needle" n
      WHERE i."removedAt" IS NULL AND fold_search_text(i."code") LIKE n."pattern"
        ${unlessTakenOver(Prisma.sql`i."code"`)}
      UNION ALL
      SELECT p."id", ${EPartnerSearchMatchField.MergedCode}, m."code", NULL, p."kind"
      FROM "partners" m JOIN "partners" p ON p."id" = m."mergedIntoId", "needle" n
      WHERE fold_search_text(m."code") LIKE n."pattern"
      ${withPrivateFields ? privateFieldsSql(words) : Prisma.empty}`;
    return toSearch(rows);
  }

  /**
   * UC 4.1 step 7: the merge suggestions of which either partner has the words in its code or its
   * name, whatever their case and Vietnamese marks, in the order of the list.
   */
  async findMergeSuggestionIds(
    words: string,
    { status, isOldestFirst }: { status?: EPartnerMergeSuggestionStatus; isOldestFirst: boolean },
  ): Promise<string[]> {
    const direction = isOldestFirst ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      WITH "needle" AS (SELECT fold_search_text(${containing(words)}) AS "pattern")
      SELECT s."id"
      FROM "partner_merge_suggestions" s
        JOIN "partners" f ON f."id" = s."firstPartnerId"
        JOIN "partners" o ON o."id" = s."secondPartnerId", "needle" n
      WHERE (
          fold_search_text(f."code") LIKE n."pattern"
          OR fold_search_text(f."name") LIKE n."pattern"
          OR fold_search_text(o."code") LIKE n."pattern"
          OR fold_search_text(o."name") LIKE n."pattern"
        )
        ${
          status === undefined
            ? Prisma.empty
            : Prisma.sql`AND s."status" = ${status}::"PartnerMergeSuggestionStatus"`
        }
      ORDER BY s."createdAt" ${direction}, s."id" ${direction}`;
    return rows.map(({ id }) => id);
  }
}

/** Not a code of a merged partner that the partner kept has taken since (UC 4.10 3a). */
const notTakenOver = (code: Prisma.Sql): Prisma.Sql => Prisma.sql`AND NOT EXISTS (
  SELECT 1 FROM "partners" k WHERE k."id" = p."mergedIntoId" AND k."code" = ${code}
)`;

/** UNION ALL branches for the fields only whoever may edit partners searches. */
const privateFieldsSql = (words: string): Prisma.Sql => {
  const identityNo = containing(normalizeIdentityNo(words));
  // A number is often looked for as a bank statement prints it, in groups.
  const accountNo = containing(normalizeBankAccountNo(words.replace(/\s/g, '')));
  const phone = toPhoneKey(words);
  return Prisma.sql`
    UNION ALL
    SELECT p."id", ${EPartnerSearchMatchField.IdentityNo}, p."identityNo", NULL, p."kind"
    FROM "partners" p
    WHERE p."identityNo" ILIKE ${identityNo}
    UNION ALL
    SELECT p."id", ${EPartnerSearchMatchField.IdentityNo}, o."no", NULL, p."kind"
    FROM "partners" p CROSS JOIN LATERAL unnest(p."otherIdentityNos") AS o("no")
    WHERE o."no" ILIKE ${identityNo}
    UNION ALL
    SELECT p."id", ${EPartnerSearchMatchField.BankAccount}, b."accountNo",
      COALESCE(b."foreignBankName", k."shortName"), p."kind"
    FROM "partner_bank_accounts" b
      JOIN "banks" k ON k."id" = b."bankId"
      JOIN "partners" p ON p."id" = b."partnerId"
    WHERE b."accountNo" LIKE ${accountNo}
    ${
      // Words of only spaces, dots and dashes would find every phone.
      phone === ''
        ? Prisma.empty
        : Prisma.sql`
          UNION ALL
          SELECT p."id", ${EPartnerSearchMatchField.Phone}, p."phone", NULL, p."kind"
          FROM "partners" p
          WHERE regexp_replace(p."phone", '[[:space:].-]', '', 'g') LIKE ${containing(phone)}`
    }
    UNION ALL
    SELECT p."id", ${EPartnerSearchMatchField.Email}, p."email", NULL, p."kind"
    FROM "partners" p
    WHERE p."email" ILIKE ${containing(words)}`;
};

const toSearch = (rows: readonly IFoundRow[]): IPartnerSearch => {
  const explained = new Set<string>();
  const matches = new Map<string, IPartnerSearchMatch[]>();
  for (const { id, field, value, bankName, kind } of rows) {
    if (field === null || value === null) {
      explained.add(id);
      continue;
    }
    const found = matches.get(id) ?? [];
    const match = {
      field,
      value: showMatched(field, value, kind),
      bankName,
    };
    // An old code taken back, or the same number twice among a person's ID numbers.
    if (!found.some((other) => isSameMatch(other, match))) {
      found.push(match);
    }
    matches.set(id, found);
  }
  matches.forEach((found) => found.sort(byFieldThenValue));
  return {
    ids: [...new Set([...explained, ...matches.keys()])],
    matchesOf: (id) => (explained.has(id) ? [] : (matches.get(id) ?? [])),
  };
};
