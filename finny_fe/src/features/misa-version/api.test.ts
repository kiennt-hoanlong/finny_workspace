import { EJournalEntryInputMode } from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { downloadJournalAttachment } from '@/features/journal';
import { ApiContractError } from '@/lib';
import {
  editedMisaEntryDetailFixture,
  journalEntryInputFixture,
  misaClosingResultFixture,
  misaEntryDetailFixture,
  misaEntryHistoryFixture,
  misaEntryTakenFixture,
  misaOpenEntriesFixture,
  orphanMisaEntryDetailFixture,
  outdatedMisaEntryDetailFixture,
  server,
} from '@/test-utils';

import {
  closeMisaPeriod,
  editMisaEntry,
  getMisaEntry,
  getMisaEntryHistory,
  getOpenMisaEntries,
  keepMisaEntry,
  takeOriginalEntry,
} from './api';

import type { TMisaEntryInput } from '@finny/shared';

const MISA_URL = '*/journal-entries/:id/misa-version';
const read = { version: 2, originalChanges: 1 };

/** Every request to the MISA version of an entry, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown }[] = [];
  server.use(
    http.all(/\/misa-version/, async ({ request }) => {
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        path: new URL(request.url).pathname.replace('/api/backend', ''),
        body: text ? (JSON.parse(text) as unknown) : null,
      });
      // Falls through to the default handlers, which answer.
    }),
  );
  return requests;
};

describe('the API of an entry in the MISA version', () => {
  it('writes each path with the id as it is, and sends back what the page read', async () => {
    const requests = recordRequests();
    const { postingDate, documentDate, documentTypeId, description, currencyCode, lines } =
      journalEntryInputFixture;
    const entry: TMisaEntryInput = {
      postingDate,
      documentDate,
      documentTypeId,
      documentNumber: 'PKT-2027-00001',
      description,
      currencyCode,
      inputMode: EJournalEntryInputMode.Line,
      lines,
      attachments: [],
    };

    await getMisaEntry('je 1');
    await getMisaEntryHistory('je 1');
    await editMisaEntry({ id: 'je 1', input: { ...read, entry } });
    await keepMisaEntry({ id: 'je 1', read });
    await takeOriginalEntry({ id: 'je 1', read });

    const path = '/journal-entries/je%201/misa-version';
    expect(requests).toEqual([
      { method: 'GET', path, body: null },
      { method: 'GET', path: `${path}/history`, body: null },
      { method: 'PUT', path, body: { ...read, entry } },
      { method: 'POST', path: `${path}/keep`, body: read },
      { method: 'POST', path: `${path}/take-original`, body: read },
    ]);
  });

  it.each([
    ['closed, the same as the original', misaEntryDetailFixture],
    ['edited', editedMisaEntryDetailFixture],
    ['to compare with an original that was amended', outdatedMisaEntryDetailFixture],
    ['to compare with an original that was cancelled', orphanMisaEntryDetailFixture],
  ])('reads an entry %s', async (_, detail) => {
    server.use(http.get(MISA_URL, () => HttpResponse.json(detail)));

    expect(await getMisaEntry(detail.entry.id)).toEqual(detail);
  });

  it('reads the history', async () => {
    server.use(http.get(`${MISA_URL}/history`, () => HttpResponse.json(misaEntryHistoryFixture)));

    expect(await getMisaEntryHistory('je-1')).toEqual(misaEntryHistoryFixture);
  });

  it.each([
    ['the entry as the original has it', misaEntryTakenFixture],
    ['nothing, once a cancelled entry left the MISA version', { detail: null }],
  ])('reads what taking the original leaves: %s', async (_, taken) => {
    server.use(http.post(`${MISA_URL}/take-original`, () => HttpResponse.json(taken)));

    expect(await takeOriginalEntry({ id: 'je-1', read })).toEqual(taken);
  });

  it('refuses an answer that leaves out the state of the entry', async () => {
    server.use(
      http.get(MISA_URL, () => HttpResponse.json({ ...misaEntryDetailFixture, standing: null })),
    );

    await expect(getMisaEntry('je-1')).rejects.toBeInstanceOf(ApiContractError);
  });

  it('reads a file from the MISA version: the original may not have it', async () => {
    const requests = recordRequests();

    await downloadJournalAttachment({ entryId: 'je-1', attachmentId: 'ma 1', isMisaVersion: true });

    expect(requests.map(({ path }) => path)).toEqual([
      '/journal-entries/je-1/misa-version/attachments/ma%201/file',
    ]);
  });
});

describe('the API of closing the MISA version (UC 4.19)', () => {
  it('reads the open entries of a period, by its id as it is', async () => {
    const asked: string[] = [];
    server.use(
      http.get('*/misa-closings/open-entries', ({ request }) => {
        asked.push(new URL(request.url).search);
        // Falls through to the default handler, which answers.
      }),
    );

    expect(await getOpenMisaEntries('ap 1&2')).toEqual(misaOpenEntriesFixture);
    expect(asked).toEqual(['?periodId=ap+1%262']);
  });

  it('sends the whole list as it was read, and reads what was closed', async () => {
    const sent: unknown[] = [];
    server.use(
      http.post('*/misa-closings', async ({ request }) => {
        sent.push(await request.clone().json());
      }),
    );
    const input = {
      periodId: 'ap-2027-01',
      entries: [
        { id: 'mo-1', version: 1, originalChanges: 0, isLeftOpen: true },
        { id: 'mo-4', version: 0, originalChanges: 0, isLeftOpen: false },
      ],
    };

    expect(await closeMisaPeriod(input)).toEqual(misaClosingResultFixture);
    expect(sent).toEqual([input]);
  });
});
