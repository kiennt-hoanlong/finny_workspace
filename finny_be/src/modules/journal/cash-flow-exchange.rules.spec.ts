import { ECashFlowClassification, ECashFlowDirection } from '@finny/shared';
import {
  classifyCashFlowPart,
  ICashFlowMappingRow,
} from '../cash-flow-mappings/cash-flow-mapping.rules';
import { hasExchangeDifference, placeExchangeDifferences } from './cash-flow-exchange.rules';
import {
  groupCashFlowParts,
  ICashFlowSourceLine,
  splitCashFlowParts,
} from './journal-cash-flow.rules';

const { In, Out } = ECashFlowDirection;
const { Excluded, Unclassified } = ECashFlowClassification;

/** The sample transactions the preloaded mapping has a row of its own for. */
const CAPITAL_BACK = 'NV051';
const BANK_INTEREST = 'NV052';

const row = (
  direction: ECashFlowDirection,
  code: string,
  indicator: string | null,
  sampleEntryId: string | null = null,
): ICashFlowMappingRow => ({
  id: [direction, code, sampleEntryId ?? ''].join('-'),
  direction,
  contraAccountId: code,
  sampleEntryId,
  reportLineId: indicator,
  isExcluded: indicator === null,
  label: code,
});

/** As FIN-02 is preloaded, an account standing for its id and an indicator for its own. */
const MAPPING: readonly ICashFlowMappingRow[] = [
  row(In, '131', '01'),
  row(In, '515', '27'),
  row(In, '515', '26', CAPITAL_BACK),
  row(In, '515', '06', BANK_INTEREST),
  row(In, '1121', null),
  row(In, '1122', null),
  row(Out, '331', '02'),
  row(Out, '3411', '34'),
  row(Out, '635', '04'),
  row(Out, '6427', '02'),
  row(Out, '1121', null),
];

type TSide = 'debit' | 'credit';
/** Side, account, dong, and what sets the line apart. */
type TLine = [TSide, string, number, Partial<ICashFlowSourceLine>?];

const DONG_ALONE = { isDongAlone: true };
/** The one partner of these entries that is a company of the group. */
const HOAN_LONG = { partnerId: 'hoan-long' };

const toLines = (lines: readonly TLine[]): ICashFlowSourceLine[] =>
  lines.map(([side, accountCode, amount, over = {}], index) => ({
    lineNo: index + 1,
    pairNo: null,
    accountId: accountCode,
    accountCode,
    debit: side === 'debit' ? amount : 0,
    credit: side === 'credit' ? amount : 0,
    partnerId: null,
    isDongAlone: false,
    ...over,
  }));

const place = (
  given: readonly TLine[],
  {
    templateId = null,
    effectLineId = '61',
  }: { templateId?: string | null; effectLineId?: string | null } = {},
) => {
  const lines = toLines(given);
  const parts = splitCashFlowParts(lines).map((part) => ({
    ...part,
    ...classifyCashFlowPart(part, { rows: MAPPING, chains: new Map() }, templateId),
    isInternal: part.contraPartnerId === HOAN_LONG.partnerId,
    isByCurrencyRule: false,
  }));
  return groupCashFlowParts(
    placeExchangeDifferences(parts, {
      dongAloneLineNos: new Set(
        lines.filter(({ isDongAlone }) => isDongAlone).map(({ lineNo }) => lineNo),
      ),
      templateRowIds: new Set(
        MAPPING.filter(({ sampleEntryId }) => sampleEntryId !== null).map(({ id }) => id),
      ),
      effectLineId,
    }),
  );
};

/** Direction, amount, contra accounts, indicator (or its class) of each cash line. */
const read = (...args: Parameters<typeof place>) =>
  place(...args).map(({ direction, amount, contraAccountText, classification, indicatorId }) => [
    direction,
    amount,
    contraAccountText,
    indicatorId ?? classification,
  ]);

describe('hasExchangeDifference', () => {
  const lines = toLines([
    ['debit', '1122', 1],
    ['credit', '515', 1],
  ]);

  it('is asked of an entry in a foreign currency with a line of 515 or 635', () => {
    expect(hasExchangeDifference('USD', lines)).toBe(true);
    expect(hasExchangeDifference('VND', lines)).toBe(false);
    expect(
      hasExchangeDifference(
        'USD',
        toLines([
          ['debit', '1122', 1],
          ['credit', '131', 1],
        ]),
      ),
    ).toBe(false);
  });
});

describe('placeExchangeDifferences (QT-78 b, c)', () => {
  describe('1. a cash line that moves dong alone', () => {
    it.each<[string, TLine[], unknown[]]>([
      [
        'a gain',
        [
          ['debit', '1122', 500_000, DONG_ALONE],
          ['credit', '515', 500_000],
        ],
        [In, 500_000, '515', '61'],
      ],
      [
        'a loss',
        [
          ['debit', '635', 12_000],
          ['credit', '1122', 12_000, DONG_ALONE],
        ],
        [Out, 12_000, '635', '61'],
      ],
    ])('is the effect of the rate: %s', (_case, lines, expected) => {
      expect(read(lines)).toEqual([expected]);
    });

    it('is so whatever the sample transaction, and as one line against several accounts', () => {
      const lines: TLine[] = [
        ['debit', '1122', 500_000, DONG_ALONE],
        ['credit', '515', 300_000],
        ['credit', '331', 200_000],
      ];
      expect(read(lines, { templateId: BANK_INTEREST })).toEqual([[In, 500_000, '331, 515', '61']]);
    });

    it('names the rule and no row of the mapping', () => {
      const [group] = place([
        ['debit', '1122', 500_000, DONG_ALONE],
        ['credit', '515', 500_000],
      ]);
      expect(group?.parts).toMatchObject([
        { mappingRowId: null, mappingLabel: null, isByCurrencyRule: true },
      ]);
    });

    it('waits for the accountant while B03 is not loaded', () => {
      const lines: TLine[] = [
        ['debit', '1122', 500_000, DONG_ALONE],
        ['credit', '515', 500_000],
      ];
      expect(read(lines, { effectLineId: null })).toEqual([[In, 500_000, '515', Unclassified]]);
    });
  });

  describe('2. a cash line against 515 or 635 and other accounts', () => {
    it.each<[string, TLine[], unknown[]]>([
      [
        'a customer pays 1.000 USD',
        [
          ['debit', '1122', 25_500_000],
          ['credit', '131', 25_000_000],
          ['credit', '515', 500_000],
        ],
        [In, 25_500_000, '131', '01'],
      ],
      [
        'a supplier is paid 1.000 USD',
        [
          ['debit', '331', 25_000_000],
          ['debit', '635', 300_000],
          ['credit', '1122', 25_300_000],
        ],
        [Out, 25_300_000, '331', '02'],
      ],
      [
        'a loan is paid back with its interest',
        [
          ['debit', '3411', 25_000_000],
          ['debit', '635', 1_250_000],
          ['credit', '1122', 26_250_000],
        ],
        [Out, 26_250_000, '3411', '34'],
      ],
    ])('is one line of the other account: %s', (_case, lines, expected) => {
      expect(read(lines)).toEqual([expected]);
    });

    it('shares the difference in proportion, the odd dong on the last account', () => {
      expect(
        read([
          ['debit', '331', 10_000_000],
          ['debit', '635', 100],
          ['debit', '3411', 20_000_000],
          ['credit', '1122', 30_000_100],
        ]),
      ).toEqual([
        [Out, 10_000_033, '331', '02'],
        [Out, 20_000_067, '3411', '34'],
      ]);
    });

    it('keeps money within the group of companies apart, each with its share', () => {
      const groupsOf = (first: Partial<ICashFlowSourceLine>) =>
        place([
          ['debit', '1122', 25_500_000],
          ['credit', '131', 15_000_000, first],
          ['credit', '131', 10_000_000, { partnerId: 'minh-an' }],
          ['credit', '515', 500_000],
        ]).map(({ contraPartnerId, amount }) => [contraPartnerId, amount]);
      expect(groupsOf(HOAN_LONG)).toEqual([
        ['hoan-long', 15_300_000],
        ['minh-an', 10_200_000],
      ]);
      expect(groupsOf({ partnerId: 'song-hong' })).toEqual([[null, 25_500_000]]);
    });

    it('says by which row of the mapping, that of the other account', () => {
      const [group] = place([
        ['debit', '331', 25_000_000],
        ['debit', '635', 300_000],
        ['credit', '1122', 25_300_000],
      ]);
      expect(group?.parts).toMatchObject([
        { contraLineNo: 1, amount: 25_300_000, mappingLabel: '331', isByCurrencyRule: false },
      ]);
    });

    it('puts the difference of an exchange between two cash accounts under line 61', () => {
      expect(
        read([
          ['debit', '1121', 25_300_000],
          ['credit', '1122', 25_000_000],
          ['credit', '515', 300_000],
        ]),
      ).toEqual([
        [In, 25_000_000, '1122', Excluded],
        [In, 300_000, '515', '61'],
        [Out, 25_000_000, '1121', Excluded],
      ]);
    });

    it('shares it between the effect of the rate and what else was paid with the exchange', () => {
      expect(
        read([
          ['debit', '1121', 30_000_000],
          ['debit', '331', 10_000_000],
          ['debit', '635', 400_000],
          ['credit', '1122', 40_400_000],
        ]),
      ).toEqual([
        [In, 30_000_000, '1122', Excluded],
        [Out, 30_000_000, '1121', Excluded],
        [Out, 10_100_000, '331', '02'],
        [Out, 300_000, '635', '61'],
      ]);
    });

    it('leaves it a line apart when the mapping has a row for the sample transaction', () => {
      const lines: TLine[] = [
        ['debit', '1122', 26_000_000],
        ['credit', '131', 25_000_000],
        ['credit', '515', 1_000_000],
      ];
      expect(read(lines, { templateId: CAPITAL_BACK })).toEqual([
        [In, 25_000_000, '131', '01'],
        [In, 1_000_000, '515', '26'],
      ]);
      // A sample transaction the mapping has no row for changes nothing.
      expect(read(lines, { templateId: 'NV060' })).toEqual([[In, 26_000_000, '131', '01']]);
    });
  });

  describe('3. a cash line against 515 or 635 alone, or neither', () => {
    it.each<[string, string | null, TLine[], unknown[]]>([
      [
        'interest of 10 USD',
        null,
        [
          ['debit', '1122', 250_000],
          ['credit', '515', 250_000],
        ],
        [In, 250_000, '515', '27'],
      ],
      [
        'interest of 10 USD by its sample transaction',
        BANK_INTEREST,
        [
          ['debit', '1122', 250_000],
          ['credit', '515', 250_000],
        ],
        [In, 250_000, '515', '06'],
      ],
      [
        'interest of 50 USD paid',
        null,
        [
          ['debit', '635', 1_250_000],
          ['credit', '1122', 1_250_000],
        ],
        [Out, 1_250_000, '635', '04'],
      ],
    ])('goes by the mapping: %s', (_case, templateId, lines, expected) => {
      expect(read(lines, { templateId })).toEqual([expected]);
    });

    it('looks at each line apart: a pair 635 / 1122 beside the payment of the loan', () => {
      expect(
        read([
          ['debit', '3411', 25_000_000, { pairNo: 1 }],
          ['credit', '1122', 25_000_000, { pairNo: 1 }],
          ['debit', '635', 1_250_000, { pairNo: 2 }],
          ['credit', '1122', 1_250_000, { pairNo: 2 }],
        ]),
      ).toEqual([
        [Out, 25_000_000, '3411', '34'],
        [Out, 1_250_000, '635', '04'],
      ]);
    });
  });
});
