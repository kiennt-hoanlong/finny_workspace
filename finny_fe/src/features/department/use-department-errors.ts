import { useTranslation } from 'react-i18next';

import { getFieldErrors, pickDrawnFieldErrors } from '@/lib';

import { DEPARTMENT_DRAWN_ERRORS, getDepartmentSaveErrorKey } from './format';

import type { TDepartmentFormInput } from './schemas';
import type { TDepartmentFormApi } from './use-department-form';

/**
 * The refusals of a department dialog: each refused field gets its sentence of UC 4.7 under it
 * (`applyRefusal`, `errorText`), any other refusal shows above the fields (`saveErrorKey`).
 * `error` is the save that failed last.
 */
export const useDepartmentErrors = (form: TDepartmentFormApi, error: unknown) => {
  const { t } = useTranslation(['department', 'common']);

  return {
    applyRefusal: (failure: unknown): void =>
      pickDrawnFieldErrors(failure, DEPARTMENT_DRAWN_ERRORS).forEach(({ field, key }) =>
        form.setError(field, { type: 'server', message: key }),
      ),
    errorText: (field: keyof TDepartmentFormInput, label = ''): string | undefined => {
      const message = form.formState.errors[field]?.message;
      if (!message) return undefined;
      const mentions = getFieldErrors(error).find((entry) => entry.field === field)?.mentions ?? [];
      // 3b names the company and the code taken, 3f the company and the department that carries the
      // mark; 3d names one person.
      const [company, code] = mentions;
      return t(message, { field: label, name: mentions.join(', '), company, code });
    },
    saveErrorKey: getDepartmentSaveErrorKey(error),
  };
};

export type TDepartmentErrorsApi = ReturnType<typeof useDepartmentErrors>;
