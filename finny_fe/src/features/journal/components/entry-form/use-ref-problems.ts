import { useTranslation } from 'react-i18next';

import { getRefsToChoose } from './stopped-refs';

import type { TEntrySideFormValues, TLineRef } from '../../form-schemas';
import type { ILineUsage } from './line-usage';

/** What a box of a copied row says while it is to be chosen again; `undefined` for the others. */
export const useRefProblems = (
  row: Omit<TEntrySideFormValues, 'dueDate' | 'dueDateBasis'>,
  usage: ILineUsage,
) => {
  const { t } = useTranslation('journal');
  const refs = getRefsToChoose(row, usage);
  return (ref: TLineRef): string | undefined =>
    refs.includes(ref) ? t('entryForm.copy.chooseAgain') : undefined;
};
