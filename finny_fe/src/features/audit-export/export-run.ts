import { AUDIT_EXPORT_POLL_MS, EAuditExportStatus } from '@finny/shared';

import { holdSessionUser, isApiError, saveBlob } from '@/lib';

import { createAuditExport, downloadAuditExport, getAuditExport } from './api';

import type { IAuditLogQuery } from '@finny/shared';

/** The file could not be written (UC-04 E2). */
export class AuditExportFailedError extends Error {
  constructor() {
    super('The audit log export failed');
    this.name = 'AuditExportFailedError';
  }
}

export type TAuditExportRun =
  | { status: 'idle' }
  | { status: 'running' }
  /** The file is saved; `rowCount` lines are in it. */
  | { status: 'done'; rowCount: number }
  | { status: 'failed'; error: unknown };

interface IRunRequest {
  filter: IAuditLogQuery;
  upToSeq: number;
}

/** What was asked last, kept so that asking again after a failure goes on with the same export. */
interface IAsked extends IRunRequest {
  key: string;
  exportId: string | null;
}

/**
 * The one export of this tab. It lives outside the screen that started it: once "Xuất" is pressed
 * it goes on to its file when the dialog is closed and when another page of Finny is opened
 * (decided by the owner, 31/12/2026). Nothing here is data of the server kept twice: it is the
 * progress of a press.
 */
let run: TAuditExportRun = { status: 'idle' };
let asked: IAsked | null = null;
const listeners = new Set<() => void>();

const set = (next: TAuditExportRun): void => {
  run = next;
  listeners.forEach((listener) => listener());
};

export const subscribeAuditExportRun = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const readAuditExportRun = (): TAuditExportRun => run;

/** After its outcome was told. */
export const settleAuditExportRun = (): void => {
  if (run.status === 'done' || run.status === 'failed') set({ status: 'idle' });
};

/** For a test: as when the tab was opened. */
export const resetAuditExportRun = (): void => {
  asked = null;
  set({ status: 'idle' });
};

const isSame = (left: IRunRequest, right: IRunRequest): boolean =>
  left.upToSeq === right.upToSeq && JSON.stringify(left.filter) === JSON.stringify(right.filter);

const wait = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Asks until the file is written; rejects when it could not be. One question at a time. */
const waitForFile = async (id: string): Promise<number> => {
  const { status, rowCount } = await getAuditExport(id);
  if (status === EAuditExportStatus.Failed) throw new AuditExportFailedError();
  if (status === EAuditExportStatus.Ready) return rowCount ?? 0;
  await wait(AUDIT_EXPORT_POLL_MS);
  return waitForFile(id);
};

const NOT_FOUND = 404;

/** The export was removed, or is not of whoever asks now. */
const isGone = (error: unknown): boolean => isApiError(error) && error.status === NOT_FOUND;

const carryOut = async (request: IAsked): Promise<void> => {
  const isSameUser = holdSessionUser();
  try {
    const exportId = request.exportId ?? (await createAuditExport(request)).id;
    Object.assign(request, { exportId });
    const rowCount = await waitForFile(exportId);
    const { blob, fileName } = await downloadAuditExport(exportId);
    // Someone else signed in on this tab meanwhile: the file is not theirs.
    if (!isSameUser()) {
      resetAuditExportRun();
      return;
    }
    saveBlob(blob, fileName);
    asked = null;
    set({ status: 'done', rowCount });
  } catch (error) {
    // Someone else signed in on this tab meanwhile: the failure is not theirs to be told.
    if (!isSameUser()) {
      resetAuditExportRun();
      return;
    }
    // A file that failed, or an export that is no longer there, is asked for anew; a lost
    // connection goes on with the same export.
    if (error instanceof AuditExportFailedError || isGone(error)) asked = null;
    set({ status: 'failed', error });
  }
};

/**
 * "Xuất": one export at a time, however often it is pressed. Pressed again after a failure with
 * the same filters, it goes on with the export already asked for (same key), so nothing is made
 * twice.
 */
export const startAuditExportRun = (request: IRunRequest): void => {
  if (run.status === 'running') return;
  if (!asked || !isSame(asked, request)) {
    asked = { ...request, key: crypto.randomUUID(), exportId: null };
  }
  set({ status: 'running' });
  void carryOut(asked);
};
