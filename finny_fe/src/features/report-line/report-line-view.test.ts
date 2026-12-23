import { EReportTemplate } from '@finny/shared';

import { makeAccount, makeReportLine } from '@/test-utils';

import { getAccountChain, getReportLineRows, isLineUnassigned } from './report-line-view';

import type { TReportLineFilter } from './search-params';

const LINES = [
  makeReportLine({ id: '100', code: '100', name: 'A - TÀI SẢN NGẮN HẠN', isTotal: true }),
  makeReportLine({
    id: '110',
    code: '110',
    name: 'I. Tiền và các khoản tương đương tiền',
    parentId: '100',
    isTotal: true,
  }),
  makeReportLine({ id: '111', code: '111', name: '1. Tiền', parentId: '110', accountCount: 3 }),
  makeReportLine({ id: '130', code: '130', name: 'III. Phải thu', parentId: '100', isTotal: true }),
  makeReportLine({ id: '134', code: '134', parentId: '130' }),
  makeReportLine({
    id: '137',
    code: '137',
    name: '6. Dự phòng phải thu khó đòi (*)',
    parentId: '130',
    accountCount: 1,
    isNegative: true,
  }),
];
const OPEN: ReadonlySet<string> = new Set();

const codesOf = (search: string, filter: TReportLineFilter = 'all', closedIds = OPEN) =>
  getReportLineRows(LINES, { search, filter, closedIds }).map(({ line }) => line.code);

describe('getReportLineRows (4.5 bước 2, QT-24 e)', () => {
  it('H05 puts each line under the one above it', () => {
    const rows = getReportLineRows(LINES, { search: '', filter: 'all', closedIds: OPEN });

    expect(rows.map(({ line, depth, kind }) => [line.code, depth, kind])).toEqual([
      ['100', 0, 'expanded'],
      ['110', 1, 'expanded'],
      ['111', 2, 'leaf'],
      ['130', 1, 'expanded'],
      ['134', 2, 'leaf'],
      ['137', 2, 'leaf'],
    ]);
  });

  it('H05 leaves out the lines under a closed one', () => {
    expect(codesOf('', 'all', new Set(['110']))).toEqual(['100', '110', '130', '134', '137']);
  });

  it('H12, E05 finds by code or name without marks, and keeps the lines above', () => {
    expect(codesOf('134')).toEqual(['100', '130', '134']);
    expect(codesOf('PHAI THU')).toEqual(['100', '130', '134', '137']);
    expect(codesOf('zzz')).toEqual([]);
  });

  it('shows a line found under a closed one', () => {
    expect(codesOf('134', 'all', new Set(['130']))).toEqual(['100', '130', '134']);
  });

  it('H13 filters the lines without an account, the totals and the bracketed ones', () => {
    expect(codesOf('', 'unassigned')).toEqual(['100', '130', '134']);
    expect(codesOf('', 'total')).toEqual(['100', '110', '130']);
    expect(codesOf('', 'negative')).toEqual(['100', '130', '137']);
  });
});

describe('isLineUnassigned (QT-91 c)', () => {
  it('E06 leaves out the totals and line 60 of B03', () => {
    expect(isLineUnassigned(makeReportLine())).toBe(true);
    expect(isLineUnassigned(makeReportLine({ isTotal: true }))).toBe(false);
    expect(isLineUnassigned(makeReportLine({ accountCount: 1 }))).toBe(false);
    expect(isLineUnassigned(makeReportLine({ template: EReportTemplate.B03, code: '60' }))).toBe(
      false,
    );
  });
});

describe('getAccountChain (issue #73)', () => {
  const ACCOUNTS = [
    makeAccount({ id: 'a-341', code: '341', parentId: null }),
    makeAccount({ id: 'a-3411', code: '3411', parentId: 'a-341' }),
  ];

  it('E12 gives an account with those above it', () => {
    expect(getAccountChain(ACCOUNTS, 'a-3411')).toEqual(['3411', '341']);
    expect(getAccountChain(ACCOUNTS, '')).toEqual([]);
  });
});
