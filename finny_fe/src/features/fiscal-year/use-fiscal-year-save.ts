import { useRef } from 'react';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { uploadFile } from '@/features/stored-file';

import { createFiscalYear, updateFiscalYear } from './api';
import { composeCreateInput, composeUpdateInput } from './fiscal-year-view';
import { STALE_AFTER_WRITE } from './queries';

import type { IFiscalYearDefaults, IFiscalYearFile, IFiscalYearView } from '@finny/shared';

import type { TFiscalYearFormFile, TFiscalYearFormValues } from './schemas';
import type { IFiscalYearFileIds } from './types';

export type TWriteFiscalYear = (
  values: TFiscalYearFormValues,
  files: IFiscalYearFileIds,
  isConfirmed: boolean,
) => Promise<IFiscalYearView>;

/** "Mở năm tài chính": writes a new year, as the form that opened on `defaults` holds it. */
export const composeOpenWrite =
  (defaults: Pick<IFiscalYearDefaults, 'isFirstYear' | 'canChooseFirstPeriod'>): TWriteFiscalYear =>
  async (values, files, isConfirmed) =>
    createFiscalYear(composeCreateInput(values, defaults, files, isConfirmed));

/** "Sửa": writes what the form changed of `year`. */
export const composeEditWrite =
  (year: IFiscalYearView): TWriteFiscalYear =>
  async (values, files, isConfirmed) =>
    updateFiscalYear({ id: year.id, input: composeUpdateInput(year, values, files, isConfirmed) });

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
  onSaved: (saved: IFiscalYearView) => void,
) => {
  const queryClient = useQueryClient();
  const uploaded = useRef(new Map<File, IFiscalYearFile>());

  const resolveFileId = async (value: TFiscalYearFormFile | null): Promise<string | null> => {
    if (!value) return null;
    if (!value.file) return value.id;
    const stored = uploaded.current.get(value.file) ?? (await uploadFile(value.file));
    uploaded.current.set(value.file, stored);
    return stored.id;
  };

  return useMutation({
    mutationFn: async ({ values, isConfirmed }: ISaveVariables) => {
      const taxNoticeFileId = await resolveFileId(values.taxNoticeFile);
      const fsFileId = await resolveFileId(values.fsFile);
      return write(values, { taxNoticeFileId, fsFileId }, isConfirmed);
    },
    onSuccess: async (saved) => {
      await Promise.all(
        STALE_AFTER_WRITE.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      onSaved(saved);
    },
  });
};
