import {
  EApiErrorCode,
  ELedgerCheckType,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  ERunDiscrepancyList,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, hasErrorCode } from '@/lib';
import {
  closingNightlyRunFixture,
  earlierNightlyRunFixture,
  emptyOpenDiscrepancyPageFixture,
  EVIDENCE_FILE_TEXT,
  failedNightlyRunFixture,
  failedRecalculationRunFixture,
  findReconciliationRunDetailFixture,
  manuallyResolvedDiscrepancyFixture,
  maskedOpenDiscrepancyGroupFixture,
  nightlyRunDetailFixture,
  nightlyRunFixture,
  openDiscrepancyFixture,
  openDiscrepancyPageFixture,
  periodLockRunFixture,
  recalculationRunDetailFixture,
  recalculationRunFixture,
  recalculationRunWithRemainderFixture,
  reconciliationRefusalFixtures,
  reconciliationRunHistoryPageFixture,
  reconciliationRunPageFixture,
  runningRecalculationRunFixture,
  server,
} from '@/test-utils';

import {
  downloadDiscrepancyAttachment,
  getOpenDiscrepancies,
  getReconciliationRun,
  getReconciliationRuns,
  recalculateBalances,
  resolveDiscrepancy,
} from './api';
import { openDiscrepancyPageSchema, reconciliationRunPageSchema } from './schemas';

const NOTE = 'Số dư theo đối tượng cộng hai lần khi ghi sổ lại, các dòng bút toán đúng';
const RECALCULATE_URL = '*/balance-reconciliation/recalculate';

/** Every request to the reconciliation, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown }[] = [];
  server.use(
    http.all(/\/balance-reconciliation/, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        path: `${url.pathname.replace('/api/backend', '')}${url.search}`,
        body: text ? (JSON.parse(text) as unknown) : null,
      });
      // Falls through to the default handlers, which answer.
    }),
  );
  return requests;
};

const refuseRecalculation = ({ status, body }: { status: number; body: object }) =>
  server.use(http.post(RECALCULATE_URL, () => HttpResponse.json(body, { status })));

describe('balance reconciliation API', () => {
  it('asks for the runs, a run and the open lines, leaving out what is not given', async () => {
    const requests = recordRequests();
    const everyFilter = {
      page: 2,
      from: '2027-01-28',
      to: '2027-02-02',
      kind: EReconciliationRunKind.Nightly,
      status: EReconciliationRunStatus.Failed,
      openOnly: true,
    };

    const answers = [
      await getReconciliationRuns({}),
      await getReconciliationRuns(everyFilter),
      await getReconciliationRuns({ page: 1, from: '', openOnly: false }),
      await getReconciliationRun({ id: nightlyRunFixture.id }),
      await getReconciliationRun({
        id: recalculationRunFixture.id,
        list: ERunDiscrepancyList.Closed,
        page: 1,
      }),
      await getOpenDiscrepancies({ page: 3 }),
    ];

    expect(requests.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'GET /balance-reconciliation/runs',
      'GET /balance-reconciliation/runs?page=2&from=2027-01-28&to=2027-02-02&kind=NIGHTLY&status=FAILED&openOnly=true',
      'GET /balance-reconciliation/runs?page=1',
      `GET /balance-reconciliation/runs/${nightlyRunFixture.id}`,
      `GET /balance-reconciliation/runs/${recalculationRunFixture.id}?list=CLOSED&page=1`,
      'GET /balance-reconciliation/open-discrepancies?page=3',
    ]);
    expect(answers).toEqual([
      reconciliationRunPageFixture,
      reconciliationRunPageFixture,
      reconciliationRunPageFixture,
      nightlyRunDetailFixture,
      recalculationRunDetailFixture,
      openDiscrepancyPageFixture,
    ]);
  });

  it('marks a line with its note and its files, and starts a recalculation with its note', async () => {
    const requests = recordRequests();
    const { id } = openDiscrepancyFixture;
    const input = { note: NOTE, storedFileIds: ['sf-1', 'sf-2'] };

    const closed = await resolveDiscrepancy({ discrepancyId: id, input });
    const run = await recalculateBalances({ note: NOTE });

    expect(requests).toEqual([
      {
        method: 'POST',
        path: `/balance-reconciliation/discrepancies/${id}/resolve`,
        body: input,
      },
      { method: 'POST', path: '/balance-reconciliation/recalculate', body: { note: NOTE } },
    ]);
    expect(closed).toEqual({ closedCount: 1 });
    expect(run).toEqual(runningRecalculationRunFixture);
  });

  it('reads an evidence file as its bytes, from the line it was attached to', async () => {
    const requests = recordRequests();
    const { id, attachments } = manuallyResolvedDiscrepancyFixture;

    const file = await downloadDiscrepancyAttachment({ discrepancyId: id, attachmentId: 'da-2' });

    expect(attachments.map((attachment) => attachment.id)).toContain('da-2');
    expect(requests.map(({ path }) => path)).toEqual([
      `/balance-reconciliation/discrepancies/${id}/attachments/da-2`,
    ]);
    expect(await file.text()).toBe(EVIDENCE_FILE_TEXT);
  });

  it.each([
    ['a line that is not there', 'disc-of-another-company', 0, EApiErrorCode.DiscrepancyNotFound],
    [
      'a line someone closed first',
      manuallyResolvedDiscrepancyFixture.id,
      0,
      EApiErrorCode.DiscrepancyAlreadyResolved,
    ],
    ['a sixth file', openDiscrepancyFixture.id, 6, EApiErrorCode.DiscrepancyAttachmentLimit],
  ])('says by its code that marking was refused for %s', async (_case, id, fileCount, code) => {
    const storedFileIds = Array.from({ length: fileCount }, (_file, index) => `sf-${index}`);

    const error = await resolveDiscrepancy({
      discrepancyId: id,
      input: { note: NOTE, storedFileIds },
    }).catch((reason: unknown) => reason);

    expect(hasErrorCode(error, code)).toBe(true);
  });

  it('says by its code that a recalculation is already running', async () => {
    refuseRecalculation(reconciliationRefusalFixtures.recalculationRunning);

    const error = await recalculateBalances({ note: NOTE }).catch((reason: unknown) => reason);

    expect(hasErrorCode(error, EApiErrorCode.RecalculationRunning)).toBe(true);
  });

  it('names the check and the period of the incident that keeps balances from being recalculated', async () => {
    refuseRecalculation(reconciliationRefusalFixtures.ledgerIncidentOpen);

    const error = await recalculateBalances({ note: NOTE }).catch((reason: unknown) => reason);

    expect(hasErrorCode(error, EApiErrorCode.LedgerIncidentOpen) && error.mentions).toEqual([
      ELedgerCheckType.EntryChecksum,
      '2027-01',
    ]);
  });

  it('refuses an answer that is not what the contract says', async () => {
    server.use(
      http.post(RECALCULATE_URL, () =>
        HttpResponse.json({ ...runningRecalculationRunFixture, status: 'LOST' }),
      ),
    );

    await expect(recalculateBalances({ note: NOTE })).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe('balance reconciliation fixtures', () => {
  const runs = [
    nightlyRunFixture,
    earlierNightlyRunFixture,
    recalculationRunFixture,
    runningRecalculationRunFixture,
    failedRecalculationRunFixture,
    recalculationRunWithRemainderFixture,
    closingNightlyRunFixture,
    failedNightlyRunFixture,
    periodLockRunFixture,
  ];

  it.each(runs.map(({ id }) => id))('serve the run %s as the contract says', async (id) => {
    const found = await getReconciliationRun({ id });
    const closed = await getReconciliationRun({ id, list: ERunDiscrepancyList.Closed });

    expect(found).toEqual(findReconciliationRunDetailFixture(id));
    expect(closed).toEqual(findReconciliationRunDetailFixture(id, ERunDiscrepancyList.Closed));
  });

  it('answer 404 for a run that is not there', async () => {
    const error = await getReconciliationRun({ id: 'run-of-another-company' }).catch(
      (reason: unknown) => reason,
    );

    expect(hasErrorCode(error, EApiErrorCode.NotFound)).toBe(true);
  });

  it('hold the other lists of the design as the contract says', () => {
    const maskedPage = {
      ...emptyOpenDiscrepancyPageFixture,
      items: [maskedOpenDiscrepancyGroupFixture],
    };

    expect(reconciliationRunPageSchema.parse(reconciliationRunHistoryPageFixture)).toEqual(
      reconciliationRunHistoryPageFixture,
    );
    expect(openDiscrepancyPageSchema.parse(maskedPage)).toEqual(maskedPage);
    expect(openDiscrepancyPageSchema.parse(emptyOpenDiscrepancyPageFixture)).toEqual(
      emptyOpenDiscrepancyPageFixture,
    );
  });
});
