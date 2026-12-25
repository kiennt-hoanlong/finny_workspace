import { getSeedRowState } from './seed-row-state';

const BEFORE = { debit: '334', credit: '112' };
const AFTER = { debit: '3341', credit: '1121' };

describe('getSeedRowState (decision of 25/12/2026, point 4)', () => {
  it.each([
    [{ debit: '334', credit: '112' }, 'OLD'],
    [{ debit: '3341', credit: '1121' }, 'NEW'],
    // E30: half of it edited, whichever half: the whole row is the user's.
    [{ debit: '334', credit: '1121' }, 'EDITED'],
    [{ debit: '334', credit: '3348' }, 'EDITED'],
    [{ debit: '3348', credit: '1111' }, 'EDITED'],
    [{ debit: null, credit: '112' }, 'EDITED'],
  ])('reads %j as %s', (current, state) => {
    expect(getSeedRowState(current, BEFORE, AFTER)).toBe(state);
  });

  it('looks at the cells to change alone', () => {
    const row = { ...BEFORE, note: 'Kế toán trưởng đã sửa' };

    expect(getSeedRowState(row, BEFORE, AFTER)).toBe('OLD');
  });

  it('tells an empty cell from a filled one', () => {
    expect(getSeedRowState({ note: null }, { note: null }, { note: 'x' })).toBe('OLD');
    expect(getSeedRowState({ note: '' }, { note: null }, { note: 'x' })).toBe('EDITED');
  });
});
