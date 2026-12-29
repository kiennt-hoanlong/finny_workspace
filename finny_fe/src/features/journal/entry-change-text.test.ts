import { EApiErrorCode, ECompanyRole } from '@finny/shared';

import { createI18n } from '@/i18n';
import { ApiError, NetworkError } from '@/lib';

import { formatEntryChange } from './entry-change-text';

const { JournalEntryChanged, JournalEntryChangedByYou, JournalEntryRemoved, JournalEntryStale } =
  EApiErrorCode;
/** 10:05 on 12/01/2027 in Hà Nội. */
const WHEN = '2027-01-12T03:05:00.000Z';
const CHAU = ['Lê Minh Châu', ECompanyRole.ChiefAccountant, WHEN];

const refusal = (code: EApiErrorCode, mentions: string[]): ApiError =>
  new ApiError(409, 'English', { code, mentions });

describe('formatEntryChange', () => {
  const tell = (error: unknown, locale: 'vi' | 'en' = 'vi') => {
    const i18n = createI18n(locale);
    const [t, tCommon] = [i18n.getFixedT(locale, 'journal'), i18n.getFixedT(locale, 'common')];
    return formatEntryChange(t, tCommon, error);
  };

  it('names who changed the entry, their role and when (MSG-CHUNG-02)', () => {
    const error = refusal(JournalEntryChanged, ['BT-2027-00010', ...CHAU]);

    expect(tell(error)).toBe(
      'Bút toán BT-2027-00010 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    expect(tell(error, 'en')).toMatch(/^Entry BT-2027-00010 was changed by Lê Minh Châu, /);
  });

  it('leaves the role out when the server names none', () => {
    const error = refusal(JournalEntryChanged, ['BT-2027-00010', 'Lê Minh Châu', '', WHEN]);

    expect(tell(error)).toBe(
      'Bút toán BT-2027-00010 đã được Lê Minh Châu đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says so when it was the user, in another tab (MSG-CHUNG-03)', () => {
    expect(tell(refusal(JournalEntryChangedByYou, ['BT-2027-00010', WHEN]))).toBe(
      'Bạn vừa đổi bút toán BT-2027-00010 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('names a draft by no number, which it does not have', () => {
    expect(tell(refusal(JournalEntryChanged, ['', ...CHAU]))).toBe(
      'Bút toán đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    expect(tell(refusal(JournalEntryChangedByYou, ['', WHEN]))).toBe(
      'Bạn vừa đổi bút toán ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says who deleted the draft (MSG-CHUNG-10)', () => {
    const error = refusal(JournalEntryRemoved, CHAU);

    expect(tell(error)).toBe(
      'Bút toán đã được Lê Minh Châu, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
    expect(tell(error, 'en')).toMatch(/^The draft entry was deleted by Lê Minh Châu, /);
  });

  it('keeps the common sentence when the server does not say who', () => {
    expect(tell(refusal(JournalEntryChanged, ['BT-2027-00010']))).toMatch(/Hãy tải lại trang/);
  });

  it('leaves any other failure to its caller', () => {
    expect(tell(refusal(JournalEntryStale, []))).toBeNull();
    expect(tell(new NetworkError())).toBeNull();
    expect(tell(null)).toBeNull();
  });
});
