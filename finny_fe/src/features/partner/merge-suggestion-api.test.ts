import { EApiErrorCode, EPartnerMergeSuggestionStatus, EPartnerStatus } from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, hasErrorCode } from '@/lib';
import {
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionMismatchFixture,
  partnerMergeSuggestionPageFixture,
  partnerPageFixture,
  server,
} from '@/test-utils';

import {
  confirmPartnerMerge,
  createPartnerMergeSuggestion,
  getPartnerMergeSuggestionById,
  getPartnerMergeSuggestions,
  getPartners,
  rejectPartnerMergeSuggestion,
} from './api';

import type { JsonBodyType } from 'msw';

/** Answers the next GET to `path` with `body`, and keeps the query it was sent with. */
const captureQuery = (path: string, body: JsonBodyType): (() => object) => {
  let url = new URL('http://localhost');
  server.use(
    http.get(path, ({ request }) => {
      url = new URL(request.url);
      return HttpResponse.json(body);
    }),
  );
  return () => Object.fromEntries(url.searchParams);
};

describe('partner merge suggestion API', () => {
  it('lists the suggestions of a status', async () => {
    const query = captureQuery('*/partner-merge-suggestions', partnerMergeSuggestionPageFixture);

    const page = await getPartnerMergeSuggestions({
      status: EPartnerMergeSuggestionStatus.Pending,
      limit: 1,
    });

    expect(query()).toEqual({ status: EPartnerMergeSuggestionStatus.Pending, limit: '1' });
    expect(page.meta.total).toBe(3);
    expect(page.items[0]?.first).toEqual({
      id: 'pt-131',
      code: 'DT00131',
      name: 'Cty Minh An',
      status: EPartnerStatus.Active,
    });
  });

  it('sends a pair and tells a suggestion that was already waiting', async () => {
    let sent: unknown;
    server.use(
      http.post('*/partner-merge-suggestions', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ suggestion: partnerMergeSuggestionFixture, isExisting: true });
      }),
    );
    const input = { firstPartnerId: 'pt-131', secondPartnerId: 'pt-125' };

    const result = await createPartnerMergeSuggestion(input);

    expect(sent).toEqual(input);
    expect(result.isExisting).toBe(true);
    expect(result.suggestion.suggestedKeepId).toBe('pt-125');
  });

  it('reads a suggestion by its id, and tells an unknown id by its code', async () => {
    const suggestion = await getPartnerMergeSuggestionById(
      partnerMergeSuggestionMismatchFixture.id,
    );
    const error: unknown = await getPartnerMergeSuggestionById('pms-404').catch(
      (caught: unknown) => caught,
    );

    expect(suggestion.identityMismatches).toEqual(['TAX_CODE']);
    expect(hasErrorCode(error, EApiErrorCode.NotFound)).toBe(true);
  });

  it('merges the other partner into the one kept, with the verification note', async () => {
    const { id } = partnerMergeSuggestionMismatchFixture;

    const merged = await confirmPartnerMerge({
      id,
      input: { keepPartnerId: 'pt-126', typedCode: 'DT00136', verificationNote: 'Đã gọi điện' },
    });

    expect(merged.status).toBe(EPartnerMergeSuggestionStatus.Merged);
    expect(merged.decision).toMatchObject({
      kept: { code: 'DT00126' },
      merged: { code: 'DT00136' },
      verificationNote: 'Đã gọi điện',
    });
    expect(merged.first.partner.mergedInto?.code).toBe('DT00126');
  });

  it('rejects with the reason, and tells a suggestion someone else decided first', async () => {
    const { id } = partnerMergeSuggestionFixture;

    const rejected = await rejectPartnerMergeSuggestion({ id, input: { reason: 'Khác nhau' } });
    server.use(
      http.post('*/partner-merge-suggestions/:id/reject', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMergeSuggestionDecided }, { status: 409 }),
      ),
    );
    const error: unknown = await rejectPartnerMergeSuggestion({
      id,
      input: { reason: 'Khác nhau' },
    }).catch((caught: unknown) => caught);

    expect(rejected.decision?.rejectReason).toBe('Khác nhau');
    expect(hasErrorCode(error, EApiErrorCode.PartnerMergeSuggestionDecided)).toBe(true);
  });

  it('asks for the partners that are not merged, for the picker of the second partner', async () => {
    const query = captureQuery('*/partners', partnerPageFixture);

    await getPartners({ q: 'minh an', isMerged: false });

    expect(query()).toEqual({ q: 'minh an', isMerged: 'false' });
  });

  it('refuses a signal QT-21 does not have', async () => {
    server.use(
      http.get('*/partner-merge-suggestions/:id', () =>
        HttpResponse.json({ ...partnerMergeSuggestionFixture, signals: ['SAME_ADDRESS'] }),
      ),
    );

    await expect(
      getPartnerMergeSuggestionById(partnerMergeSuggestionFixture.id),
    ).rejects.toBeInstanceOf(ApiContractError);
  });
});
