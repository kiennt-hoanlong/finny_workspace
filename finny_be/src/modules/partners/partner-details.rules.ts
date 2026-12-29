import { ICodedRef, IPartnerOldCode } from '@finny/shared';

/** The file of an import, or the outside system of a sync run. */
export const nameImport = ({
  fileName,
  externalSystem,
}: {
  fileName: string | null;
  externalSystem: string | null;
}): string => fileName ?? externalSystem ?? '';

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
