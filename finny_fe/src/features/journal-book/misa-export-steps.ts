import { EMisaExportBlockerCode, EMisaExportNoticeCode } from '@finny/shared';

import type { IMisaExport, IMisaExportCheck, IMisaExportInput } from '@finny/shared';

/** 11a and 11d: a period with nothing to export, or nothing of what was asked for. */
export interface IMisaNothingFound {
  code: typeof EMisaExportBlockerCode.NoEntries | typeof EMisaExportBlockerCode.NothingNew;
  periodId: string;
}

/** The dialog with the period, and why the last press of "Xuất" made nothing. */
interface IMisaFormStep {
  kind: 'form';
  nothingFound: IMisaNothingFound | null;
  /** Why the last try failed, `null` before any. */
  error: unknown;
  /** The export asked for last, when no answer told whether it was made. */
  unanswered: IMisaExportInput | null;
}

/** Where an export to MISA stands, hence which dialog is on screen (UC 4.7 bước 11, 11a–11e). */
export type TMisaExportStep =
  | IMisaFormStep
  /** 11e: a catch-up period, which MISA holds already: asked before the export is made. */
  | { kind: 'catchUp'; input: IMisaExportInput }
  /** The export was made but its file did not arrive: it is fetched again, not made again. */
  | { kind: 'downloadFailed'; made: IMisaExport };

export const MISA_FORM_STEP: IMisaFormStep = {
  kind: 'form',
  nothingFound: null,
  error: null,
  unanswered: null,
};

export const isSameMisaExport = (one: IMisaExportInput, other: IMisaExportInput): boolean =>
  one.periodId === other.periodId && one.onlyNew === other.onlyNew;

export const nothingFoundStep = (nothingFound: IMisaNothingFound): IMisaFormStep => ({
  ...MISA_FORM_STEP,
  nothingFound,
});

/** What the check of `input` (4.9) leaves to show; `null` when the export can be made at once. */
export const stepOfMisaCheck = (
  { blockers, notices }: IMisaExportCheck,
  input: IMisaExportInput,
): TMisaExportStep | null => {
  const { periodId } = input;
  const { NoEntries, NothingNew } = EMisaExportBlockerCode;
  const nothing = [NoEntries, NothingNew].find((code) =>
    blockers.some((each) => each.code === code),
  );
  if (nothing) return nothingFoundStep({ code: nothing, periodId });
  if (notices.some(({ code }) => code === EMisaExportNoticeCode.CatchUpPeriod)) {
    return { kind: 'catchUp', input };
  }
  return null;
};
