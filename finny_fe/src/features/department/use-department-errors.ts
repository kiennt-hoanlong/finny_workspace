import { useTranslation } from 'react-i18next';

import { findStaleRecordText, getFieldErrors, pickDrawnFieldErrors } from '@/lib';
import { formatIsoAsVnDate } from '@mindra-ui';

import { DEPARTMENT_DRAWN_ERRORS, getDepartmentSaveErrorKey } from './format';
import { useDepartmentRemovedText } from './use-department-removed-text';

import type { TDepartmentFormInput } from './schemas';
import type { TDepartmentFormApi } from './use-department-form';

/**
 * The refusals of a department dialog: each refused field gets its sentence of UC 4.7 under it
 * (`applyRefusal`, `errorText`), any other refusal shows above the fields (`saveErrorText`).
 * `error` is the save that failed last.
 */
export const useDepartmentErrors = (form: TDepartmentFormApi, error: unknown) => {
  const { t } = useTranslation(['department', 'common']);
  const { t: tCommon } = useTranslation('common');
  const removedText = useDepartmentRemovedText();
  const saveErrorKey = getDepartmentSaveErrorKey(error);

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
      // mark; 3d names one person, and when leaving (QT-43.7 b) their last working day and company.
      const [company, code] = mentions;
      const [person, day = '', place] = mentions;
      return t(message, {
        field: label,
        name: mentions.join(', '),
        company,
        code,
        person,
        date: formatIsoAsVnDate(day),
        place,
      });
    },
    saveErrorText:
      removedText(error) ??
      findStaleRecordText(error, tCommon) ??
      (saveErrorKey && t(saveErrorKey)),
  };
};

export type TDepartmentErrorsApi = ReturnType<typeof useDepartmentErrors>;
