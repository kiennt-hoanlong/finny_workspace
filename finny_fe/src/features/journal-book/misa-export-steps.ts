import { EMisaExportBlockerCode, EMisaExportNoticeCode } from '@finny/shared';

import type {
  IMisaExport,
  IMisaExportBlocker,
  IMisaExportCheck,
  IMisaExportInput,
} from '@finny/shared';

/** The reasons about an account (11c): each is a line of "Chưa xuất được sang MISA". */
const ACCOUNT_BLOCKERS: readonly EMisaExportBlockerCode[] = [
  EMisaExportBlockerCode.AccountMappingUnconfirmed,
  EMisaExportBlockerCode.AccountRuleMissing,
];

/**
 * The dialog with the period. `emptyPeriodId`: the period found without a posted entry (11a).
 * `error`: why the last try failed, `null` before any.
 */
interface IMisaFormStep {
  kind: 'form';
  emptyPeriodId: string | null;
  error: unknown;
}

/** Where an export to MISA stands, hence which dialog is on screen (UC 4.7 bước 11, 11a–11e). */
export type TMisaExportStep =
  | IMisaFormStep
  /** 11c: accounts whose MISA rule is not settled. Nothing was made. */
  | { kind: 'blocked'; blockers: IMisaExportBlocker[] }
  /** 11d: "only new entries", and every entry of the period is in an export already. */
  | { kind: 'nothingNew'; periodId: string }
  /** 11e: a catch-up period, which MISA holds already: asked before the export is made. */
  | { kind: 'catchUp'; input: IMisaExportInput }
  /** The export was made but its file did not arrive: it is fetched again, not made again. */
  | { kind: 'downloadFailed'; made: IMisaExport };

export const MISA_FORM_STEP: IMisaFormStep = { kind: 'form', emptyPeriodId: null, error: null };

/** What the check of `input` (4.9) leaves to show; `null` when the export can be made at once. */
export const stepOfMisaCheck = (
  { blockers, notices }: IMisaExportCheck,
  input: IMisaExportInput,
): TMisaExportStep | null => {
  const accountBlockers = blockers.filter(({ code }) => ACCOUNT_BLOCKERS.includes(code));
  if (accountBlockers.length > 0) return { kind: 'blocked', blockers: accountBlockers };
  const codes = blockers.map(({ code }) => code);
  if (codes.includes(EMisaExportBlockerCode.NoEntries)) {
    return { ...MISA_FORM_STEP, emptyPeriodId: input.periodId };
  }
  if (codes.includes(EMisaExportBlockerCode.NothingNew)) {
    return { kind: 'nothingNew', periodId: input.periodId };
  }
  if (notices.some(({ code }) => code === EMisaExportNoticeCode.CatchUpPeriod)) {
    return { kind: 'catchUp', input };
  }
  return null;
};
