import { createI18n } from '@/i18n';
import { WRITE_ERROR_CASES } from '@/test-utils';

import { getCurrencyErrorText } from './currency-error-text';

const i18n = createI18n('vi');
const context = {
  t: i18n.getFixedT('vi', 'currency'),
  tAccount: i18n.getFixedT('vi', 'account'),
  tCommon: i18n.getFixedT('vi', 'common'),
  companyName: 'Mindra',
  isAdministrator: false,
};

describe('getCurrencyErrorText', () => {
  it.each(WRITE_ERROR_CASES)('says %s', (_, error, sentence) => {
    expect(getCurrencyErrorText(error, context)).toBe(sentence);
  });
});
