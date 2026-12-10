import { formatVnNumber } from '@mindra-ui';

import type { TFunction } from 'i18next';

/**
 * An amount of dong as the books write it, whatever the language of the page: whole dong with a
 * dot between the thousands, then the sign design 4.9 writes, "44.000.000 đ". The sign is text
 * shown to the user, so it comes from the locale files: `t` of any namespace reads it.
 */
export const formatVnd = (amount: number, t: TFunction): string =>
  t('common:money.vnd', { amount: formatVnNumber(amount, 0) });
