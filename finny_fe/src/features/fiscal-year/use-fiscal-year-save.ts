import { useRef } from 'react';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { holdSessionUser } from '@/lib';

import { createFiscalYear, updateFiscalYear, uploadFiscalYearFile } from './api';
import { composeCreateInput, composeUpdateInput } from './fiscal-year-view';
import { STALE_AFTER_WRITE } from './queries';

import type {
  IApprovalSendInput,
  IFiscalYearDefaults,
  IFiscalYearDetail,
  IFiscalYearView,
  IUploadedStoredFile,
} from '@finny/shared';

import type { TFiscalYearFormFile, TFiscalYearFormValues } from './schemas';
import type { IFiscalYearFileIds } from './types';

export interface IFiscalYearWriteOptions {
  /** The user pressed "Mở năm" on the question about an unusual first year (5d, 5e1). */
  isConfirmed: boolean;
  /** 4.3 3c: the reason and evidence of the send dialog, for a change that waits for the CEO. */
  approval?: IApprovalSendInput;
}

export type TWriteFiscalYear = (
  values: TFiscalYearFormValues,
  files: IFiscalYearFileIds,
  options: IFiscalYearWriteOptions,
) => Promise<IFiscalYearDetail>;

/** "Mở năm tài chính": writes a new year, as the form that opened on `defaults` holds it. */
export const composeOpenWrite =
  (defaults: Pick<IFiscalYearDefaults, 'isFirstYear' | 'canChooseFirstPeriod'>): TWriteFiscalYear =>
  async (values, files, { isConfirmed }) =>
    createFiscalYear(composeCreateInput(values, defaults, files, isConfirmed));

/** "Sửa": writes what the form changed of `year`, with the reason of the send dialog if any. */
export const composeEditWrite =
  (year: IFiscalYearView): TWriteFiscalYear =>
  async (values, files, { isConfirmed, approval }) =>
    updateFiscalYear({
      id: year.id,
      input: {
        ...composeUpdateInput(year, values, files, isConfirmed),
        ...(approval
          ? { approvalReason: approval.reason, evidenceFileIds: approval.evidenceFileIds ?? [] }
          : {}),
      },
    });

interface ISaveVariables {
  values: TFiscalYearFormValues;
  /** The user pressed "Mở năm" on the question about an unusual first year (5d, 5e1). */
  isConfirmed: boolean;
}

/**
 * Saves the form: the picked files go to the store first, then the year is written with their
 * ids. A file uploaded once is not uploaded again when the save is tried again (after the
 * question of 5d, or a refusal the user corrects). `onSaved` runs once the years are read again;
 * it lives here, not in `mutate`, whose callbacks are dropped when the form is gone.
 */
export const useFiscalYearSave = (
  write: TWriteFiscalYear,
  onSaved: (saved: IFiscalYearDetail) => void,
) => {
  const queryClient = useQueryClient();
  const uploaded = useRef(new Map<File, IUploadedStoredFile>());

  const resolveFileId = async (value: TFiscalYearFormFile | null): Promise<string | null> => {
    if (!value) return null;
    if (!value.file) return value.id;
    const stored = uploaded.current.get(value.file) ?? (await uploadFiscalYearFile(value.file));
    uploaded.current.set(value.file, stored);
    return stored.storedFileId;
  };

  const writeWith = async (
    { values, isConfirmed }: ISaveVariables,
    approval?: IApprovalSendInput,
  ) => {
    const isSameUser = holdSessionUser();
    const stopIfUserChanged = (): void => {
      if (!isSameUser()) throw new Error('Another user logged in on this tab during the save');
    };
    const taxNoticeFileId = await resolveFileId(values.taxNoticeFile);
    stopIfUserChanged();
    const fsFileId = await resolveFileId(values.fsFile);
    stopIfUserChanged();
    return write(values, { taxNoticeFileId, fsFileId }, { isConfirmed, approval });
  };
  const refresh = async () => {
    await Promise.all(
      STALE_AFTER_WRITE.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  };

  const save = useMutation({
    mutationFn: async (variables: ISaveVariables) => writeWith(variables),
    onSuccess: async (saved) => {
      await refresh();
      onSaved(saved);
    },
  });
  /**
   * 4.3 3c: the save refused for want of the CEO's confirmation, sent again with the reason of the
   * send dialog. The files already uploaded are not uploaded again.
   */
  const sendForApproval = async (approval: IApprovalSendInput): Promise<IFiscalYearDetail> => {
    if (!save.variables) throw new Error('Nothing was saved to send');
    return writeWith(save.variables, approval);
  };
  return { save, sendForApproval, refresh };
};
