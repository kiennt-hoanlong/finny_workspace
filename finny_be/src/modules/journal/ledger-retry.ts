import { EApiErrorCode } from '@finny/shared';
import { AppException } from '../../common/exceptions/app.exception';

/** Longer than the longest write of the books: a whole payroll import being posted. */
const PATIENCE_MS = 5 * 60_000;
const PAUSE_MS = 1_000;

const isLedgerBusy = (error: unknown): boolean =>
  error instanceof AppException && error.code === EApiErrorCode.LedgerBusy;

/**
 * For work nobody waits for: runs it again while another write holds the books. What a person asks
 * for answers `LEDGER_BUSY` at once instead, and is asked again.
 */
export const retryWhileBusy = async <TResult>(
  work: () => Promise<TResult>,
  { patienceMs = PATIENCE_MS, pauseMs = PAUSE_MS } = {},
): Promise<TResult> => {
  const until = Date.now() + patienceMs;
  for (;;) {
    try {
      return await work();
    } catch (error) {
      if (!isLedgerBusy(error) || Date.now() >= until) {
        throw error;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, pauseMs);
      });
    }
  }
};
