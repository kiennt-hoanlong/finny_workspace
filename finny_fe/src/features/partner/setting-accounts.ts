import type { ICodedRef } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

interface ISettingAccountChoice {
  /** Those in use at the company, by code; none while they are being read. */
  accounts: readonly ICodedRef[];
  /** Which of them the box takes: 131 or 331, and those under it (UC 4.7 3a, 3b). */
  pattern: RegExp;
  /** The heading they stand under. */
  suggestedLabel: string;
  /** The code in the box, '' when it is empty. */
  code: string;
}

/**
 * UC 4.7 bước 2: every account of the company, those the box takes first under "Gợi ý". One saved
 * before that is not in use any more stays in its box, by its code alone, until it is changed.
 */
export const composeSettingAccountOptions = ({
  accounts,
  pattern,
  suggestedLabel,
  code: chosen,
}: ISettingAccountChoice): ILookupOption[] => {
  const isListed = chosen === '' || accounts.some(({ code }) => code === chosen);
  const options = accounts.map(({ code, name }) => ({ value: code, code, name }));
  const all = isListed ? options : [{ value: chosen, code: chosen, name: '' }, ...options];
  return [
    ...all
      .filter(({ code }) => pattern.test(code))
      .map((option) => ({ ...option, group: suggestedLabel })),
    ...all.filter(({ code }) => !pattern.test(code)),
  ];
};
