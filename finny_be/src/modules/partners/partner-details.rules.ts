import {
  EPartnerCodeChangeStatus,
  EPartnerImportRowResult,
  EPartnerSource,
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

/** What the old codes of a partner are read from, each list in the order it is shown. */
export const OLD_CODE_SOURCES_SELECT = {
  code: true,
  codeChanges: {
    where: { status: EPartnerCodeChangeStatus.Approved },
    select: { id: true, oldCode: true },
    orderBy: { submittedAt: 'desc' },
  },
  // Those merged into one of them before included (QT-13.5).
  mergedFrom: { select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } },
  importedCodes: {
    where: { removedAt: null },
    select: { code: true },
    orderBy: [{ createdAt: 'desc' }, { code: 'asc' }],
  },
} as const satisfies Prisma.PartnerSelect;

/**
 * "Mã cũ" (UC 4.3 step 1). A code changed away from twice is there once, with its last request, and
 * the code the partner carries now is not old, even when it was given up and taken back since
 * (UC 4.10 3a). The code of an Excel row that the partner carried since is one of a code change.
 */
export const composeOldCodes = ({
  code: present,
  codeChanges,
  mergedFrom,
  importedCodes,
}: Prisma.PartnerGetPayload<{
  select: typeof OLD_CODE_SOURCES_SELECT;
}>): IPartnerOldCode[] => {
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
    ...importedCodes.map(({ code }) => ({ code, codeChangeId: null, mergedPartner: null })),
  ];
  return all.filter(
    ({ code }, index) =>
      code !== present && all.findIndex((oldCode) => oldCode.code === code) === index,
  );
};
