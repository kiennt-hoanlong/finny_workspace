import { isApiError } from './api-error';
import { formatVnMomentText } from './format-time';

import type { TFunction } from 'i18next';

export interface IRecordActor {
  code: string;
  name: string;
  /** As it reads on screen; empty when the person holds no role here. */
  role: string;
  time: string;
}

/**
 * MSG-CHUNG-02 and MSG-CHUNG-10: the record, who saved or deleted it, their role and when, from
 * the `mentions` of a refusal; `null` when the backend cannot say who.
 */
export const getRecordActor = (
  error: unknown,
  tCommon: TFunction<'common'>,
): IRecordActor | null => {
  if (!isApiError(error)) return null;
  const [code = '', name = '', role = '', time = ''] = error.mentions;
  if (!name || !time) return null;
  return {
    code,
    name,
    role: role && tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  };
};
