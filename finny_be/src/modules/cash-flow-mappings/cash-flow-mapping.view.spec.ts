import { ECashFlowDirection, ICashFlowMapping } from '@finny/shared';
import { compareMappings } from './cash-flow-mapping.view';

const row = (
  direction: ECashFlowDirection,
  account: string,
  indicator: string | null,
  entry: string | null = null,
): ICashFlowMapping => ({
  id: `${direction} ${account} ${entry ?? ''}`,
  direction,
  contraAccount: { id: account, code: account, name: '' },
  sampleEntry: entry === null ? null : { id: entry, code: entry, name: '' },
  indicator: indicator === null ? null : { id: indicator, code: indicator, name: '' },
  isSeeded: true,
  updatedByName: null,
  updatedAt: '2026-12-23T00:00:00.000Z',
});

describe('compareMappings (4.19 bước 1)', () => {
  it('H21 sorts by direction, then by line of B03, "Không tính" first', () => {
    const { In, Out } = ECashFlowDirection;
    const rows = [
      row(Out, '331', '02'),
      row(In, '515', '27'),
      row(Out, '111', null),
      row(In, '515', '26', 'NV051'),
      row(In, '511', '01'),
      row(In, '131', '01'),
      row(In, '112', null),
    ];

    expect([...rows].sort(compareMappings).map(({ id }) => id.trim())).toEqual([
      'IN 112',
      'IN 131',
      'IN 511',
      'IN 515 NV051',
      'IN 515',
      'OUT 111',
      'OUT 331',
    ]);
  });
});
