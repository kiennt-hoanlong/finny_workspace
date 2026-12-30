import { createI18n } from '@/i18n';
import { postedPayrollImportFixture } from '@/test-utils';

import { composePostedText } from './posted-text';

const t = createI18n('vi').getFixedT('vi', 'payrollImport');

describe('composePostedText (UC 4.16 bước 7)', () => {
  it('says how many entries were posted, and the first and last number of each kind', () => {
    expect(composePostedText(t, postedPayrollImportFixture, 'Mindra')).toEqual({
      title: 'Đã ghi sổ 16 bút toán lương tháng 09/2026 của Mindra',
      numbers:
        'từ BT-2026-00054 đến BT-2026-00069, số chứng từ từ PKT-2026-00054 đến PKT-2026-00069',
    });
  });

  it('names the one number when one entry was posted', () => {
    const posted = {
      ...postedPayrollImportFixture,
      postedCount: 1,
      entryNumbers: { first: 'BT-2026-00054', last: 'BT-2026-00054' },
      documentNumbers: { first: 'PKT-2026-00054', last: 'PKT-2026-00054' },
    };

    expect(composePostedText(t, posted, 'Mindra')).toEqual({
      title: 'Đã ghi sổ 1 bút toán lương tháng 09/2026 của Mindra',
      numbers: 'số BT-2026-00054, số chứng từ PKT-2026-00054',
    });
  });

  it('says nothing of document numbers when every one of them was typed', () => {
    const posted = { ...postedPayrollImportFixture, documentNumbers: null };

    expect(composePostedText(t, posted, 'Mindra').numbers).toBe(
      'từ BT-2026-00054 đến BT-2026-00069',
    );
  });
});
