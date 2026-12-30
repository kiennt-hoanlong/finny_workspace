import {
  composeSuggestionStatKeys,
  countSuggestionStatUses,
  IStatLine,
  matchesKeywords,
  normalizeSuggestionText,
  sortPairUses,
} from './posting-suggestion.rules';

const line = (
  lineNo: number,
  accountId: string,
  side: { debit?: number; credit?: number },
  over: Partial<IStatLine> = {},
): IStatLine => ({
  lineNo,
  pairNo: null,
  accountId,
  debit: side.debit ?? 0,
  credit: side.credit ?? 0,
  partnerId: null,
  expenseItemId: null,
  ...over,
});

describe('normalizeSuggestionText (QT-42)', () => {
  it('reads two descriptions of different months as one', () => {
    expect(normalizeSuggestionText('Thuê văn phòng tháng 1')).toBe('thue van phong thang');
    expect(normalizeSuggestionText('THUE VAN PHONG THANG 12')).toBe('thue van phong thang');
  });

  it('folds đ, the marks of a text saved decomposed, and the spaces digits leave', () => {
    expect(normalizeSuggestionText('Đổi  tiền 2027 đợt 3'.normalize('NFD'))).toBe('doi tien dot');
  });

  it('is cut to the 255 characters of its column, without a space at the end', () => {
    const long = `${'a'.repeat(254)} b c`;

    expect(normalizeSuggestionText(long)).toBe('a'.repeat(254));
  });

  it('leaves nothing of a description made of digits', () => {
    expect(normalizeSuggestionText(' 2027 / 01 ')).toBe('/');
    expect(normalizeSuggestionText('2027')).toBe('');
  });
});

describe('matchesKeywords (QT-41 a)', () => {
  const description = normalizeSuggestionText('Trả tiền thuê văn phòng tháng 1');

  it('finds a keyword of the list in the description, whatever its marks', () => {
    expect(matchesKeywords(description, 'tiền nhà, THUÊ VĂN PHÒNG')).toBe(true);
    expect(matchesKeywords(description, 'tiền điện\nthuê văn phòng')).toBe(true);
  });

  it('matches whole words only', () => {
    expect(matchesKeywords(description, 'thue van phon')).toBe(false);
    expect(matchesKeywords(description, 'tien thue')).toBe(true);
  });

  it('finds nothing without keywords or without a description', () => {
    expect(matchesKeywords(description, null)).toBe(false);
    expect(matchesKeywords(description, ' , ;')).toBe(false);
    expect(matchesKeywords('', 'thuê văn phòng')).toBe(false);
  });
});

describe('composeSuggestionStatKeys (data-design 3.14)', () => {
  it('counts each pair of accounts once, with the partner and item of the entry', () => {
    const keys = composeSuggestionStatKeys('Chi phí tư vấn tháng 1', [
      line(1, '6427', { debit: 30 }, { expenseItemId: 'item' }),
      line(2, '133', { debit: 3 }),
      line(3, '331', { credit: 33 }, { partnerId: 'partner' }),
    ]);

    expect(keys).toEqual([
      {
        normalizedDescription: 'chi phi tu van thang',
        partnerId: 'partner',
        expenseItemId: 'item',
        dimensionKey: 'partner:item',
        debitAccountId: '6427',
        creditAccountId: '331',
      },
      expect.objectContaining({ debitAccountId: '133', creditAccountId: '331' }),
    ]);
  });

  it('writes a dash for what the entry does not name, and a repeated pair once', () => {
    const keys = composeSuggestionStatKeys('Rút tiền', [
      line(1, '111', { debit: 10 }, { pairNo: 1 }),
      line(2, '112', { credit: 10 }, { pairNo: 1 }),
      line(3, '111', { debit: 5 }, { pairNo: 2 }),
      line(4, '112', { credit: 5 }, { pairNo: 2 }),
    ]);

    expect(keys).toEqual([
      expect.objectContaining({
        dimensionKey: '-:-',
        debitAccountId: '111',
        creditAccountId: '112',
      }),
    ]);
  });
});

describe('countSuggestionStatUses (data-design 5.8)', () => {
  const rent = (month: number, over: Partial<IStatLine> = {}) => ({
    description: `Thuê văn phòng tháng ${month}`,
    lines: [line(1, '6427', { debit: 30 }, over), line(2, '331', { credit: 30 }, over)],
  });

  it('adds up the entries of a batch that use one row', () => {
    const uses = countSuggestionStatUses([
      rent(1),
      rent(2),
      rent(3, { partnerId: 'partner' }),
      { description: 'Tiền điện', lines: rent(4).lines },
    ]);

    expect(
      uses.map(({ normalizedDescription, dimensionKey, useCount }) => [
        normalizedDescription,
        dimensionKey,
        useCount,
      ]),
    ).toEqual([
      ['thue van phong thang', '-:-', 2],
      ['thue van phong thang', 'partner:-', 1],
      ['tien dien', '-:-', 1],
    ]);
  });

  it('counts nothing for no entry', () => {
    expect(countSuggestionStatUses([])).toEqual([]);
  });
});

describe('sortPairUses (QT-43 a)', () => {
  const use = (debit: string, useCount: number, day: string, credit = '331') => ({
    debitAccount: { code: debit },
    creditAccount: { code: credit },
    useCount,
    lastUsedAt: new Date(`${day}T00:00:00Z`),
  });

  it('puts the most used first, and of two used as often the one used last', () => {
    const sorted = sortPairUses([
      use('6421', 2, '2027-01-05'),
      use('6422', 5, '2027-01-01'),
      use('6423', 2, '2027-01-09'),
    ]);

    expect(sorted.map(({ debitAccount }) => debitAccount.code)).toEqual(['6422', '6423', '6421']);
  });

  it('orders the pairs of one moment by their accounts', () => {
    const sorted = sortPairUses([
      use('6427', 1, '2027-01-12'),
      use('133', 1, '2027-01-12', '3311'),
      use('133', 1, '2027-01-12', '331'),
    ]);

    expect(
      sorted.map(({ debitAccount, creditAccount }) => `${debitAccount.code}/${creditAccount.code}`),
    ).toEqual(['133/331', '133/3311', '6427/331']);
  });
});
