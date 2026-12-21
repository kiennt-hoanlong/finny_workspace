import { EJournalEntryInputMode } from '@finny/shared';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';
import { getSuggestionQuery } from './posting-suggestion';

const PARTNER = { id: 'p-1', code: 'DT00150', name: 'Công ty An Phát' };

const withPartner = (partner: typeof PARTNER | null) => ({
  inputMode: EJournalEntryInputMode.Line,
  lines: [EMPTY_ENTRY_LINE, { ...EMPTY_ENTRY_LINE, partner }],
  pairs: [],
});

describe('what the posting suggestions are asked from (UC 4.3)', () => {
  it('asks with a description that has words, and with the first partner of the rows', () => {
    expect(getSuggestionQuery('Thuê văn phòng 01/2027', withPartner(null))).toEqual({
      description: 'Thuê văn phòng 01/2027',
    });
    expect(getSuggestionQuery('', withPartner(PARTNER))).toEqual({ partnerId: 'p-1' });
  });

  it('leaves out a description of digits alone, which the backend refuses', () => {
    expect(getSuggestionQuery('2027 01', withPartner(null))).toBeNull();
    expect(getSuggestionQuery('2027 01', withPartner(PARTNER))).toEqual({ partnerId: 'p-1' });
  });

  it('asks nothing of an empty form', () => {
    expect(getSuggestionQuery('', withPartner(null))).toBeNull();
  });
});
