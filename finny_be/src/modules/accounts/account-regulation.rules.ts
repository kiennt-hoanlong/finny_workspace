import { EApiErrorCode } from '@finny/shared';

/** What a save does to the posting lock of an account (UC 4.2 luồng sửa bước 3, 4). */
export type TPostingLockChange =
  | { kind: 'NONE' }
  | { kind: 'LOCK' }
  | { kind: 'UNLOCK'; regulationId: string }
  | { kind: 'REFUSED'; code: EApiErrorCode };

/**
 * QT-11 c: lifting the lock needs a regulation as its ground (3a). Setting it again needs none
 * and drops the ground of the last unlock, which then no longer holds the regulation (issue #27).
 */
export const decidePostingLock = (
  isLocked: boolean,
  asked: boolean | undefined,
  regulationId: string | null | undefined,
): TPostingLockChange => {
  if (asked === undefined || asked === isLocked) {
    return { kind: 'NONE' };
  }
  if (asked) {
    return { kind: 'LOCK' };
  }
  return regulationId
    ? { kind: 'UNLOCK', regulationId }
    : { kind: 'REFUSED', code: EApiErrorCode.AccountUnlockRegulationRequired };
};

/** QT-11 c, QT-63 f: a shared account rests on a regulation of Hoàn Long, an own one on its company's. */
export const findRegulationCompanyId = (
  accountCompanyId: string | null,
  rootCompanyId: string,
): string => accountCompanyId ?? rootCompanyId;
