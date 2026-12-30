import {
  EApiErrorCode,
  ECashFlowClassification,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { readLockedPeriod } from '@/features/journal';
import { ApiContractError, ApiError } from '@/lib';
import {
  bulkAssignCashFlowInputFixture,
  bulkAssignCashFlowResultFixture,
  cashFlowIndicatorFixtures,
  cashFlowLineDetailFixture,
  cashFlowLinePageFixture,
  cashFlowRefusalFixtures,
  editedCashFlowLineDetailFixture,
  server,
  splitCashFlowLineInputFixture,
  splitCashFlowLinesFixture,
  supplierCashFlowLineFixture,
  unclassifiedCashFlowLineFixture,
  updatedCashFlowLineFixture,
} from '@/test-utils';

import {
  bulkAssignCashFlow,
  getCashFlowLine,
  getCashFlowLines,
  splitCashFlowLine,
  updateCashFlowLine,
} from './api';
import { readSplitMismatch } from './issues';

/** Every request to the cash lines, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown }[] = [];
  server.use(
    http.all(/\/cash-flow-lines/, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        path: `${url.pathname.replace('/api/backend', '')}${decodeURIComponent(url.search)}`,
        body: text ? (JSON.parse(text) as unknown) : null,
      });
      // Falls through to the default handlers, which answer.
    }),
  );
  return requests;
};

const refusalOf = async ({ status, body }: { status: number; body: object }) => {
  server.use(http.post('*/cash-flow-lines/:id/split', () => HttpResponse.json(body, { status })));
  return splitCashFlowLine({
    id: supplierCashFlowLineFixture.id,
    input: splitCashFlowLineInputFixture,
  }).catch((reason: unknown) => reason);
};

describe('reading the cash lines', () => {
  it('reads the periods with the filters set, and what they still have to classify', async () => {
    const requests = recordRequests();

    const all = await getCashFlowLines({ periodId: ['ap-2027-01'] });
    await getCashFlowLines({
      periodId: ['ap-2026-12', 'ap-2027-01'],
      page: 2,
      indicator: ECashFlowClassification.Unclassified,
      source: ECashFlowIndicatorSource.Accountant,
      cashSourceId: 'fs-vcb-hl',
      internal: false,
    });
    await getCashFlowLines({ periodId: ['ap-2027-01'], internal: true });

    expect(all).toEqual(cashFlowLinePageFixture);
    expect(all.meta.unclassifiedByPeriod).toEqual([
      expect.objectContaining({ count: 1, amount: 5_000_000 }),
    ]);
    expect(all.items[0]?.entry.entryNumber).toBe('BT-2027-00014');
    expect(requests.map(({ path }) => path)).toEqual([
      '/cash-flow-lines?periodId=ap-2027-01',
      '/cash-flow-lines?periodId=ap-2026-12&periodId=ap-2027-01&page=2&indicator=UNCLASSIFIED&source=ACCOUNTANT&cashSourceId=fs-vcb-hl',
      '/cash-flow-lines?periodId=ap-2027-01&internal=true',
    ]);
  });

  it('reads one line, why it has its indicator, and the parts of its group', async () => {
    server.use(
      http.get('*/cash-flow-lines/cfl-2027-00018', () =>
        HttpResponse.json(editedCashFlowLineDetailFixture),
      ),
    );
    // Installed after, so that it runs first and sees both requests.
    const requests = recordRequests();

    const line = await getCashFlowLine(supplierCashFlowLineFixture.id);
    const edited = await getCashFlowLine('cfl-2027-00018');

    expect(line).toEqual(cashFlowLineDetailFixture);
    expect(line.group.parts).toHaveLength(1);
    expect(edited.assignment.indicator?.code).toBe('06');
    expect(edited.indicator?.code).toBe('22');
    expect(requests.map(({ path }) => path)).toEqual([
      '/cash-flow-lines/cfl-2027-00016',
      '/cash-flow-lines/cfl-2027-00018',
    ]);
  });

  it('refuses a row that is not what the contract says', async () => {
    server.use(
      http.get('*/cash-flow-lines', () =>
        HttpResponse.json({ ...cashFlowLinePageFixture, meta: { page: 1 } }),
      ),
    );

    await expect(getCashFlowLines({ periodId: ['ap-2027-01'] })).rejects.toBeInstanceOf(
      ApiContractError,
    );
  });

  it('reads a list of the backend before v0.4.0, which has no figures of each period', async () => {
    const { unclassifiedByPeriod: _new, ...meta } = cashFlowLinePageFixture.meta;
    server.use(
      http.get('*/cash-flow-lines', () => HttpResponse.json({ ...cashFlowLinePageFixture, meta })),
    );

    const page = await getCashFlowLines({ periodId: ['ap-2027-01'] });

    expect(page.meta.unclassifiedByPeriod).toEqual([]);
  });
});

describe('changing an indicator', () => {
  it('sets one line, splits another, and assigns many, each by the versions read', async () => {
    const requests = recordRequests();
    const update = {
      version: 1,
      classification: ECashFlowClassification.Classified,
      indicatorId: cashFlowIndicatorFixtures.otherPaid.id,
      reason: null,
    };

    const updated = await updateCashFlowLine({
      id: unclassifiedCashFlowLineFixture.id,
      input: update,
    });
    const parts = await splitCashFlowLine({
      id: supplierCashFlowLineFixture.id,
      input: splitCashFlowLineInputFixture,
    });
    const assigned = await bulkAssignCashFlow(bulkAssignCashFlowInputFixture);

    expect(updated).toEqual(updatedCashFlowLineFixture);
    expect(parts).toEqual(splitCashFlowLinesFixture);
    expect(parts.map(({ amount }) => amount)).toEqual([12_000_000, 8_000_000]);
    expect(assigned).toEqual(bulkAssignCashFlowResultFixture);
    expect(requests.map(({ method, path, body }) => [`${method} ${path}`, body])).toEqual([
      ['PATCH /cash-flow-lines/cfl-2027-00014', update],
      ['POST /cash-flow-lines/cfl-2027-00016/split', splitCashFlowLineInputFixture],
      ['POST /cash-flow-lines/bulk-assign', bulkAssignCashFlowInputFixture],
    ]);
  });

  it('tells which lines a bulk assignment left, and why', async () => {
    const { updated, skipped } = await bulkAssignCashFlow(bulkAssignCashFlowInputFixture);

    expect(updated).toHaveLength(4);
    expect(skipped).toEqual([
      {
        id: 'cfl-2026-00110',
        reason: ECashFlowSkipReason.PeriodLocked,
        entryNumber: 'BT-2026-00110',
        period: expect.objectContaining({ startDate: '2026-12-01', isLocked: true }),
        changedByYou: false,
      },
    ]);
  });

  it('takes a line left by the backend before v0.4.0 for one changed by someone else', async () => {
    const left = {
      id: 'cfl-2027-00014',
      reason: ECashFlowSkipReason.LineStale,
      entryNumber: 'BT-2027-00014',
      period: null,
    };
    server.use(
      http.post('*/cash-flow-lines/bulk-assign', () =>
        HttpResponse.json({ updated: [], skipped: [left] }),
      ),
    );

    const { skipped } = await bulkAssignCashFlow(bulkAssignCashFlowInputFixture);

    expect(skipped).toEqual([{ ...left, changedByYou: false }]);
  });
});

describe('reading a refusal', () => {
  it('reads what the parts add up to, against the amount of the line', async () => {
    const error = await refusalOf(cashFlowRefusalFixtures.splitMismatch);

    expect(readSplitMismatch(error)).toEqual({ partsTotal: 18_000_000, lineAmount: 20_000_000 });
  });

  it.each([
    ['another refusal', new ApiError(409, 'Refused', { code: EApiErrorCode.CashFlowLineStale })],
    [
      'amounts that are not whole dong',
      new ApiError(422, 'Refused', {
        code: EApiErrorCode.CashFlowSplitMismatch,
        mentions: ['18000000.5', ''],
      }),
    ],
    ['a failure that is not a refusal', new TypeError('Failed to fetch')],
  ])('has no amounts for %s', (_case, error) => {
    expect(readSplitMismatch(error)).toBeNull();
  });

  it('names the locked period a change was refused for', async () => {
    const error = await refusalOf(cashFlowRefusalFixtures.periodLocked);

    expect(readLockedPeriod(error)).toBe('2027-01');
    expect(readSplitMismatch(error)).toBeNull();
  });
});
