import {
  EApiErrorCode,
  EJournalAttachmentPurpose,
  EJournalBlockerCode,
  IDEMPOTENCY_KEY_HEADER,
} from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { readJournalIssues, readLockedPeriod } from '@/features/journal';
import { ApiContractError, ApiError } from '@/lib';
import {
  amendedJournalEntryFixture,
  amendJournalEntryInputFixture,
  cancelledJournalEntryDetailFixture,
  journalAmendCheckFixture,
  journalAmendRefusalFixtures,
  journalEntryAttachmentsFixture,
  journalEntryNoAttachmentsFixture,
  journalRevisionDetailFixture,
  journalRevisionsFixture,
  lockedJournalAmendCheckFixture,
  orbisJournalEntryFixture,
  pendingReversalAmendCheckFixture,
  reversedJournalEntryFixture,
  reverseJournalEntryInputFixture,
  server,
  updatedContractAttachmentFixture,
} from '@/test-utils';

import {
  amendJournalEntry,
  attachJournalFiles,
  cancelJournalEntry,
  detachJournalFile,
  getJournalAmendCheck,
  getJournalRevision,
  getJournalRevisions,
  reverseJournalEntry,
  updateJournalAttachment,
} from './api';
import { readExistingReversalId } from './issues';

const { id, version } = orbisJournalEntryFixture;
const ref = { entryId: id, attachmentId: 'ja contract' };

/** Every request to the entries, as the backend would receive it. */
const recordRequests = () => {
  const requests: { method: string; path: string; body: unknown; key: string | null }[] = [];
  server.use(
    http.all(/\/journal-entries/, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.clone().text();
      requests.push({
        method: request.method,
        path: `${url.pathname.replace('/api/backend', '')}${url.search}`,
        body: text ? (JSON.parse(text) as unknown) : null,
        key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
      });
      // Falls through to the default handlers, which answer.
    }),
  );
  return requests;
};

/** What a refusal fixture becomes once the client has read it. */
const refusalOf = ({ status, body }: { status: number; body: object }): Promise<unknown> => {
  server.use(http.post('*/journal-entries/:id/:action', () => HttpResponse.json(body, { status })));
  return amendJournalEntry({ id, input: amendJournalEntryInputFixture }).catch(
    (reason: unknown) => reason,
  );
};

describe('amending, cancelling and reversing a posted entry', () => {
  it('asks what may be done, then amends and cancels the entry by its version', async () => {
    const requests = recordRequests();
    const cancel = { version, reason: 'Hợp đồng đã hủy' };

    const check = await getJournalAmendCheck(id);
    const amended = await amendJournalEntry({ id, input: amendJournalEntryInputFixture });
    const cancelled = await cancelJournalEntry({ id, input: cancel });

    expect(check).toEqual(journalAmendCheckFixture);
    expect(amended).toEqual(amendedJournalEntryFixture);
    expect(cancelled).toEqual(cancelledJournalEntryDetailFixture);
    expect(requests.map(({ method, path, body }) => [`${method} ${path}`, body])).toEqual([
      ['GET /journal-entries/je-2027-00005/amend-check', null],
      ['POST /journal-entries/je-2027-00005/amend', amendJournalEntryInputFixture],
      ['POST /journal-entries/je-2027-00005/cancel', cancel],
    ]);
  });

  it('reads every reason a correction waits for, with what its sentence quotes', async () => {
    server.use(
      http.get('*/journal-entries/:id/amend-check', () =>
        HttpResponse.json(pendingReversalAmendCheckFixture),
      ),
    );

    const check = await getJournalAmendCheck(id);

    expect(check.reverse.allowed).toBe(false);
    expect(check.reverse.blockers).toEqual([
      expect.objectContaining({
        code: EJournalBlockerCode.PendingReversalDraft,
        params: { reversalEntryId: 'je-2027-00006' },
      }),
    ]);
    expect(lockedJournalAmendCheckFixture.reversalPostingDateRange).toEqual({
      from: '2027-02-01',
      to: '2027-02-28',
    });
  });

  it('reverses under the key it is given, posted at once', async () => {
    const requests = recordRequests();

    const reversed = await reverseJournalEntry({
      id,
      idempotencyKey: 'key-1',
      input: reverseJournalEntryInputFixture,
    });

    expect(reversed).toEqual(reversedJournalEntryFixture);
    expect(reversed.entry.entryNumber).toBe('BT-2027-00006');
    expect(requests).toEqual([
      {
        method: 'POST',
        path: '/journal-entries/je-2027-00005/reversal',
        body: reverseJournalEntryInputFixture,
        key: 'key-1',
      },
    ]);
  });

  it('refuses an answer that is not what the contract says', async () => {
    server.use(
      http.get('*/journal-entries/:id/amend-check', () =>
        HttpResponse.json({ ...journalAmendCheckFixture, reverse: { allowed: true } }),
      ),
    );

    await expect(getJournalAmendCheck(id)).rejects.toBeInstanceOf(ApiContractError);
  });
});

describe('the history and the files of a posted entry', () => {
  it('reads the revisions, newest first, and one of them before and after', async () => {
    const requests = recordRequests();

    const revisions = await getJournalRevisions(id);
    const revision = await getJournalRevision({ entryId: id, revisionNo: 1 });

    expect(revisions).toEqual(journalRevisionsFixture);
    expect(revision).toEqual(journalRevisionDetailFixture);
    expect(requests.map(({ path }) => path)).toEqual([
      '/journal-entries/je-2027-00005/revisions',
      '/journal-entries/je-2027-00005/revisions/1',
    ]);
  });

  it('attaches, detaches and describes a file, each with what it needs', async () => {
    const requests = recordRequests();
    const attach = {
      version,
      reason: 'Bổ sung hợp đồng',
      files: [
        {
          storedFileId: 'sf-contract-1',
          purpose: EJournalAttachmentPurpose.Evidence,
          fileCategory: 'Hợp đồng',
          note: null,
        },
      ],
    };
    const detach = { version: version + 1, reason: 'Nhầm hợp đồng' };
    const describe = { version: 1, note: 'Bản ký ngày 02/01/2027' };

    expect(await attachJournalFiles({ id, input: attach })).toEqual(journalEntryAttachmentsFixture);
    expect(await detachJournalFile({ ...ref, input: detach })).toEqual(
      journalEntryNoAttachmentsFixture,
    );
    expect(await updateJournalAttachment({ ...ref, input: describe })).toEqual(
      updatedContractAttachmentFixture,
    );
    expect(requests.map(({ method, path, body }) => [`${method} ${path}`, body])).toEqual([
      ['POST /journal-entries/je-2027-00005/attachments', attach],
      ['POST /journal-entries/je-2027-00005/attachments/ja%20contract/remove', detach],
      ['PATCH /journal-entries/je-2027-00005/attachments/ja%20contract', describe],
    ]);
  });
});

describe('reading a refusal', () => {
  it('lists every blocker of a correction refused, as the check would', async () => {
    const error = await refusalOf(journalAmendRefusalFixtures.amendBlocked);

    expect(readJournalIssues(error)).toEqual(journalAmendRefusalFixtures.amendBlocked.body.details);
  });

  it('places a reversal dated in a period that is not open at its date', async () => {
    const error = await refusalOf(journalAmendRefusalFixtures.reversalDateNotOpen);

    expect(readJournalIssues(error)).toEqual([
      expect.objectContaining({ field: 'postingDate', params: { period: '2026-12' } }),
    ]);
  });

  it('names the reversal the entry already has, and the period that is locked', async () => {
    const exists = await refusalOf(journalAmendRefusalFixtures.reversalExists);
    const locked = await refusalOf(journalAmendRefusalFixtures.attachmentPeriodLocked);

    expect(readExistingReversalId(exists)).toBe('je-2027-00006');
    expect(readExistingReversalId(locked)).toBeNull();
    expect(readExistingReversalId(new ApiError(409, 'Refused', {}))).toBeNull();
  });

  it('keeps the code of a refusal that says nothing more', async () => {
    const error = await refusalOf(journalAmendRefusalFixtures.noChange);

    expect(error).toBeInstanceOf(ApiError);
    expect(readJournalIssues(error)).toEqual([]);
    expect(readLockedPeriod(error)).toBeNull();
    expect(error).toMatchObject({ code: EApiErrorCode.JournalEntryNoChange });
  });
});
