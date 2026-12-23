import { ECashFlowDirection } from '@finny/shared';

import { makeCashFlowMapping } from '@/test-utils';

import {
  getFiltersShowing,
  getRowAfterRemoval,
  resolveMappingPage,
  sortMappings,
  toFormValues,
} from './cash-flow-mapping-view';
import { cashFlowMappingFormSchema } from './schemas';
import { CASH_FLOW_FILTER_ALL, EXCLUDED_INDICATOR } from './search-params';

const N1 = makeCashFlowMapping();
const EXCLUDED = makeCashFlowMapping({
  id: 'cfm-111',
  direction: ECashFlowDirection.In,
  contraAccount: { id: 'acc-111', code: '111', name: 'Tiền mặt' },
  sampleEntry: null,
  indicator: null,
  isSeeded: true,
  updatedByName: null,
});
const N2 = makeCashFlowMapping({
  id: 'cfm-1121',
  contraAccount: { id: 'acc-1121', code: '1121', name: 'Tiền gửi' },
  sampleEntry: null,
  updatedByName: 'An',
});
const ROWS = [EXCLUDED, N1, N2];

const idsOf = (rows: readonly { id: string }[]): string[] => rows.map(({ id }) => id);

describe('sortMappings (2.3 dòng 7)', () => {
  it('E23 keeps the order of the backend until a header is pressed', () => {
    expect(idsOf(sortMappings(ROWS, null, 'desc'))).toEqual(['cfm-111', 'cfm-n1', 'cfm-1121']);
  });

  it('E23 sorts by account up, then down', () => {
    expect(idsOf(sortMappings(ROWS, 'contraAccount', 'asc'))).toEqual([
      'cfm-111',
      'cfm-1121',
      'cfm-n1',
    ]);
    expect(idsOf(sortMappings(ROWS, 'contraAccount', 'desc'))).toEqual([
      'cfm-n1',
      'cfm-1121',
      'cfm-111',
    ]);
  });
});

describe('getFiltersShowing (QT-93 a)', () => {
  const ALL = { q: '', direction: CASH_FLOW_FILTER_ALL, indicator: CASH_FLOW_FILTER_ALL } as const;

  it('leaves the filters the saved row matches', () => {
    const filters = { q: '33', direction: ECashFlowDirection.Out, indicator: '21' } as const;
    expect(getFiltersShowing(N1, filters)).toEqual({});
    expect(getFiltersShowing(EXCLUDED, { ...ALL, indicator: EXCLUDED_INDICATOR })).toEqual({});
  });

  it('opens the filters that would hide it', () => {
    const filters = { q: '515', direction: ECashFlowDirection.In, indicator: '07' } as const;
    expect(getFiltersShowing(N1, filters)).toEqual({ q: null, direction: null, indicator: null });
  });
});

describe('the place of a row', () => {
  const MANY = Array.from({ length: 84 }, (_, index) => ({ id: `r${index}` }));

  it('E23 opens on the page of the selected row, else on the page asked', () => {
    expect(resolveMappingPage(null, MANY, 'r60')).toBe(2);
    expect(resolveMappingPage(null, MANY, null)).toBe(1);
    expect(resolveMappingPage(9, MANY, null)).toBe(2);
  });

  it('H31, E43 selects the row above a deleted one, or the one below, or none', () => {
    expect(getRowAfterRemoval(ROWS, 'cfm-n1')).toBe('cfm-111');
    expect(getRowAfterRemoval(ROWS, 'cfm-111')).toBe('cfm-n1');
    expect(getRowAfterRemoval([N1], 'cfm-n1')).toBeNull();
  });
});

describe('the form (Bảng 4.19a)', () => {
  it('sends "Không tính" as no line, and an empty select as none', () => {
    expect(cashFlowMappingFormSchema.parse(toFormValues(EXCLUDED))).toEqual({
      direction: 'IN',
      contraAccountId: 'acc-111',
      sampleEntryId: null,
      indicatorId: null,
      isExcluded: true,
    });
    expect(cashFlowMappingFormSchema.parse(toFormValues(null))).toEqual({
      direction: null,
      contraAccountId: null,
      sampleEntryId: null,
      indicatorId: null,
      isExcluded: false,
    });
    expect(cashFlowMappingFormSchema.parse(toFormValues(N1))).toMatchObject({
      sampleEntryId: 'se-nv060',
      indicatorId: 'rl-21',
      isExcluded: false,
    });
  });
});
