import { getResendBatch } from './api';
import { RESEND_BATCH_MAX_POLLS, RESEND_BATCH_POLL_MS } from './config';

import type { INoticeResendBatch } from '@finny/shared';

const wait = async (ms: number): Promise<void> =>
  new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });

/** One read after a pause, then the next: the reads never overlap. */
const readOn = async (
  batch: INoticeResendBatch,
  readsLeft: number,
): Promise<INoticeResendBatch> => {
  if (batch.isFinished || readsLeft === 0) return batch;
  await wait(RESEND_BATCH_POLL_MS);
  return readOn(await getResendBatch(batch.id), readsLeft - 1);
};

/**
 * A batch read again until the server has sent its last notice. It gives up after
 * `RESEND_BATCH_MAX_POLLS` reads and answers the batch as last read, still unfinished: the server
 * goes on, and the list tells the rest.
 */
export const waitForResendBatch = async (
  started: INoticeResendBatch,
): Promise<INoticeResendBatch> => readOn(started, RESEND_BATCH_MAX_POLLS);
