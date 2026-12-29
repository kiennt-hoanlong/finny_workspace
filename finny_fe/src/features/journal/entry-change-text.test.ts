import { EApiErrorCode, ECompanyRole } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';

import { formatEntryChange } from './entry-change-text';

/** 10:05 on 12/01/2027 in Hà Nội. */
const WHEN = '2027-01-12T03:05:00.000Z';

const refusal = (code: EApiErrorCode, mentions: string[]): ApiError =>
  new ApiError(409, 'English', { code, mentions });

const changed = (...mentions: string[]): ApiError =>
  refusal(EApiErrorCode.JournalEntryChanged, mentions);

describe('formatEntryChange', () => {
  const tell = (error: unknown, locale: 'vi' | 'en' = 'vi') => {
    const i18n = createI18n(locale);
    const [t, tCommon] = [i18n.getFixedT(locale, 'journal'), i18n.getFixedT(locale, 'common')];
    return formatEntryChange(t, tCommon, error);
  };

  it('names who changed the entry, their role and when (MSG-CHUNG-02)', () => {
    const error = changed('BT-2027-00010', 'Lê Minh Châu', ECompanyRole.ChiefAccountant, WHEN);

    expect(tell(error)).toBe(
      'Bút toán BT-2027-00010 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    expect(tell(error, 'en')).toMatch(/^Entry BT-2027-00010 was changed by Lê Minh Châu, /);
  });

  it('leaves the role out when the server names none', () => {
    expect(tell(changed('BT-2027-00010', 'Lê Minh Châu', '', WHEN))).toBe(
      'Bút toán BT-2027-00010 đã được Lê Minh Châu đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says so when it was the user, in another tab (MSG-CHUNG-03)', () => {
    const error = refusal(EApiErrorCode.JournalEntryChangedByYou, ['BT-2027-00010', WHEN]);

    expect(tell(error)).toBe(
      'Bạn vừa đổi bút toán BT-2027-00010 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('keeps the common sentence when the server does not say who', () => {
    expect(tell(changed('BT-2027-00010'))).toMatch(/Hãy tải lại trang/);
  });

  it('leaves any other failure to its caller', () => {
    expect(tell(refusal(EApiErrorCode.JournalEntryStale, []))).toBeNull();
    expect(tell(new NetworkError())).toBeNull();
    expect(tell(null)).toBeNull();
  });
});
