import { useState } from 'react';

import { EApiErrorCode, EMisaExportBlockerCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import {
  useCreateMisaExportMutation,
  useDownloadMisaExportMutation,
  useMisaExportCheckMutation,
} from './hooks';
import { MISA_FORM_STEP, nothingFoundStep, stepOfMisaCheck } from './misa-export-steps';

import type { IMisaExport, IMisaExportInput } from '@finny/shared';

import type { TMisaExportStep } from './misa-export-steps';

/**
 * The steps of "Xuất sang MISA" (UC 4.7 bước 11, G4 mục 6): check the period (4.9), ask about what
 * the check found, make the export (4.10), then save its file (4.12). `onDone` gets the export
 * once its file is saved. Nothing is sent again by itself.
 */
export const useMisaExport = (onDone: (made: IMisaExport) => void) => {
  const [step, setStep] = useState<TMisaExportStep>(MISA_FORM_STEP);
  const check = useMisaExportCheckMutation();
  const create = useCreateMisaExportMutation();
  const download = useDownloadMisaExportMutation();
  const isPending = check.isPending || create.isPending || download.isPending;

  const showError = (error: unknown): void => {
    setStep({ ...MISA_FORM_STEP, error });
  };

  const save = (made: IMisaExport): void => {
    download.mutate(
      { id: made.id, fileName: made.fileName },
      {
        onSuccess: () => {
          onDone(made);
        },
        onError: () => {
          setStep({ kind: 'downloadFailed', made });
        },
      },
    );
  };

  // The books changed after the check: what a new check finds is shown, nothing is made.
  const recheck = (input: IMisaExportInput): void => {
    check.mutate(input, {
      onSuccess: (result) => {
        setStep(stepOfMisaCheck(result, input) ?? MISA_FORM_STEP);
      },
      onError: showError,
    });
  };

  const make = (input: IMisaExportInput): void => {
    create.mutate(input, {
      onSuccess: save,
      onError: (error) => {
        const { periodId } = input;
        const { NoEntries, NothingNew } = EMisaExportBlockerCode;
        if (hasErrorCode(error, EApiErrorCode.MisaExportBlocked)) recheck(input);
        else if (hasErrorCode(error, EApiErrorCode.MisaExportNothingToExport)) {
          setStep(nothingFoundStep({ code: NoEntries, periodId }));
        } else if (hasErrorCode(error, EApiErrorCode.MisaExportNothingNew)) {
          setStep(nothingFoundStep({ code: NothingNew, periodId }));
        } else showError(error);
      },
    });
  };

  /** "Xuất" of the dialog with the period. */
  const submit = (input: IMisaExportInput): void => {
    setStep(MISA_FORM_STEP);
    check.mutate(input, {
      onSuccess: (result) => {
        const next = stepOfMisaCheck(result, input);
        if (next) setStep(next);
        else make(input);
      },
      onError: showError,
    });
  };

  /** "Vẫn xuất" of the question about a catch-up period. */
  const confirmCatchUp = (): void => {
    if (step.kind === 'catchUp') make(step.input);
  };

  /** "Không" of that question: back to the period (11e). Not while the export is being made. */
  const cancelCatchUp = (): void => {
    if (!isPending) setStep(MISA_FORM_STEP);
  };

  /** "Tải lại tệp" once the export is made: its file only, the export is not made again. */
  const retryDownload = (): void => {
    if (step.kind === 'downloadFailed') save(step.made);
  };

  return {
    step,
    submit,
    confirmCatchUp,
    cancelCatchUp,
    retryDownload,
    isPending,
  };
};
