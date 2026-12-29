import {
  EPartnerImportRowResult,
  EPartnerSource,
  ICodedRef,
  IPartnerImportOrigin,
  IPartnerOldCode,
} from '@finny/shared';
import { Prisma } from '@prisma/client';

/** What tells the import that added a partner. */
export const IMPORT_ORIGIN_SELECT = {
  source: true,
  // A sync run links the partners it knows to rows of its own: the one that added it came first.
  importRows: {
    where: { result: EPartnerImportRowResult.Imported },
    orderBy: { import: { createdAt: 'asc' } },
    select: {
      import: { select: { id: true, fileName: true, externalSystem: true, createdAt: true } },
    },
    take: 1,
  },
} as const satisfies Prisma.PartnerSelect;

/**
 * The import that added the partner, named by its file or by the outside system of a sync run;
 * `null` for a partner added in any other way, whatever rows were linked to it since.
 */
export const findImportOrigin = ({
  source,
  importRows,
}: Prisma.PartnerGetPayload<{
  select: typeof IMPORT_ORIGIN_SELECT;
}>): IPartnerImportOrigin | null => {
  const origin = source === EPartnerSource.Excel ? importRows[0]?.import : undefined;
  return origin
    ? {
        id: origin.id,
        name: origin.fileName ?? origin.externalSystem ?? '',
        createdAt: origin.createdAt.toISOString(),
      }
    : null;
};

/** What the old codes of a partner are read from. */
export interface IOldCodeSources {
  /** The code it carries now. */
  code: string;
  /** Its approved code changes, newest first. */
  codeChanges: readonly { id: string; oldCode: string }[];
  /** The partners merged into it, those merged into one of them before included (QT-13.5). */
  mergedFrom: readonly ICodedRef[];
}

/**
 * "Mã cũ" (UC 4.3 step 1). A code changed away from twice is there once, with its last request, and
 * the code the partner carries now is not old, even when it was given up and taken back since
 * (UC 4.10 3a).
 */
export const composeOldCodes = ({
  code: present,
  codeChanges,
  mergedFrom,
}: IOldCodeSources): IPartnerOldCode[] => {
  const all = [
    ...codeChanges.map(({ id, oldCode }) => ({
      code: oldCode,
      codeChangeId: id,
      mergedPartner: null,
    })),
    ...mergedFrom.map((partner) => ({
      code: partner.code,
      codeChangeId: null,
      mergedPartner: partner,
    })),
  ];
  return all.filter(
    ({ code }, index) =>
      code !== present && all.findIndex((oldCode) => oldCode.code === code) === index,
  );
};
