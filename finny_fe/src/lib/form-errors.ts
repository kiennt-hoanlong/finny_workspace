import { getFieldErrors } from './api-error';

import type { EApiErrorCode } from '@finny/shared';

/**
 * The sentences a form draws: for a field (a key of the request body), the i18n key of each code
 * the design shows a sentence for. A code left out has no sentence on that form.
 */
export type TDrawnFieldErrors<TField extends string> = Partial<
  Record<TField, Partial<Record<EApiErrorCode, string>>>
>;

export interface IDrawnFieldError<TField extends string> {
  field: TField;
  /** The i18n key of the sentence. */
  key: string;
  /** What the sentence quotes, such as the name of a person. */
  mentions: string[];
}

/** The fields of a refused form (`FIELDS_REJECTED`) that the form has a sentence for. */
export const pickDrawnFieldErrors = <TField extends string>(
  error: unknown,
  drawn: TDrawnFieldErrors<TField>,
): IDrawnFieldError<TField>[] => {
  const isDrawnField = (field: string): field is TField => field in drawn;
  return getFieldErrors(error).flatMap(({ field, code, mentions }) => {
    const key = isDrawnField(field) ? drawn[field]?.[code] : undefined;
    return isDrawnField(field) && key ? [{ field, key, mentions }] : [];
  });
};

/**
 * The refusal of the backend that still stands: none once the form itself refused a later "Lưu",
 * which sent nothing (FIN-01 mục 6 dòng 8, 17). A form reset since (a save answered late) was not
 * refused: `isSubmitted` is off as well then.
 */
export const getStandingRefusal = <TError>(
  { isSubmitted, isSubmitSuccessful }: { isSubmitted: boolean; isSubmitSuccessful: boolean },
  error: TError,
): TError | null => (isSubmitted && !isSubmitSuccessful ? null : error);
