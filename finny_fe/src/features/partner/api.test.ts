import { EApiErrorCode, EPartnerKind, EPartnerSource } from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, hasErrorCode } from '@/lib';
import {
  partnerDuplicatePageFixture,
  partnerFixture,
  partnerGroupPageFixture,
  partnerPageFixture,
  server,
} from '@/test-utils';

import {
  addPartnerAlias,
  createPartner,
  getPartnerById,
  getPartnerDuplicates,
  getPartnerGroups,
  getPartners,
  mergePartners,
  updatePartner,
} from './api';

/** Answers the next GET to `path` with `body`, and keeps the query string it was sent with. */
const captureQuery = (path: string, body: object): (() => Record<string, string>) => {
  let query = new URLSearchParams();
  server.use(
    http.get(path, ({ request }) => {
      query = new URL(request.url).searchParams;
      return HttpResponse.json(body);
    }),
  );
  return () => Object.fromEntries(query);
};

describe('partner api', () => {
  it('sends only the filters that are set, with the page and the search text within limits', async () => {
    const sent = captureQuery('*/partners', partnerPageFixture);

    const page = await getPartners({
      page: 0,
      q: ` ${'x'.repeat(150)} `,
      kind: EPartnerKind.Individual,
      isCustomer: true,
      isSupplier: false,
      status: undefined,
      groupId: '',
      isInternal: false,
      source: EPartnerSource.Excel,
    });

    expect(page).toEqual(partnerPageFixture);
    expect(sent()).toEqual({
      page: '1',
      q: 'x'.repeat(100),
      kind: EPartnerKind.Individual,
      isCustomer: 'true',
      isSupplier: 'false',
      isInternal: 'false',
      source: EPartnerSource.Excel,
    });
  });

  it('sends no query string for an empty filter', async () => {
    const sent = captureQuery('*/partner-groups', partnerGroupPageFixture);

    await expect(getPartnerGroups({})).resolves.toEqual(partnerGroupPageFixture);
    expect(sent()).toEqual({});
  });

  it('reads a partner against the contract, and refuses one of another shape', async () => {
    await expect(getPartnerById(partnerFixture.id)).resolves.toEqual(partnerFixture);

    server.use(
      http.get('*/partners/:id', () => HttpResponse.json({ ...partnerFixture, status: 'DELETED' })),
    );

    await expect(getPartnerById(partnerFixture.id)).rejects.toBeInstanceOf(ApiContractError);
  });

  it('sends a change as PATCH to the partner it names', async () => {
    let sent: { id: unknown; body: unknown } | undefined;
    server.use(
      http.patch('*/partners/:id', async ({ params, request }) => {
        sent = { id: params.id, body: await request.json() };
        return HttpResponse.json(partnerFixture);
      }),
    );

    await updatePartner({ id: partnerFixture.id, input: { name: 'Renamed', taxCode: null } });

    expect(sent).toEqual({ id: partnerFixture.id, body: { name: 'Renamed', taxCode: null } });
  });

  it('passes on the code of a refused write', async () => {
    server.use(
      http.post('*/partners', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeTaken }, { status: 409 }),
      ),
    );

    const error = await createPartner({ code: 'NCC0001', name: 'An Phat' }).catch(
      (reason: unknown) => reason,
    );

    expect(hasErrorCode(error, EApiErrorCode.PartnerCodeTaken)).toBe(true);
  });

  it('reads the duplicate groups from their own route, not as a partner id', async () => {
    await expect(getPartnerDuplicates({})).resolves.toEqual(partnerDuplicatePageFixture);

    const sent = captureQuery('*/partners/duplicates', partnerDuplicatePageFixture);
    await getPartnerDuplicates({ page: 2, limit: 10 });

    expect(sent()).toEqual({ page: '2', limit: '10' });
  });

  it('merges the sources into the partner it names, and passes on why a merge is refused', async () => {
    let sent: { id: unknown; body: unknown } | undefined;
    server.use(
      http.post('*/partners/:id/merge', async ({ params, request }) => {
        sent = { id: params.id, body: await request.json() };
        return HttpResponse.json(partnerFixture);
      }),
    );

    await expect(
      mergePartners({ id: partnerFixture.id, input: { sourceIds: ['pt-3'] } }),
    ).resolves.toEqual(partnerFixture);
    expect(sent).toEqual({ id: partnerFixture.id, body: { sourceIds: ['pt-3'] } });

    server.use(
      http.post('*/partners/:id/merge', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
    );
    const error = await mergePartners({
      id: partnerFixture.id,
      input: { sourceIds: ['pt-3'] },
    }).catch((reason: unknown) => reason);

    expect(hasErrorCode(error, EApiErrorCode.PartnerMerged)).toBe(true);
  });

  it('adds a name to the partner it names, and answers with the partner', async () => {
    let sent: { id: unknown; body: unknown } | undefined;
    server.use(
      http.post('*/partners/:id/aliases', async ({ params, request }) => {
        sent = { id: params.id, body: await request.json() };
        return HttpResponse.json({ ...partnerFixture, aliases: ['Cty An Phat'] });
      }),
    );

    const partner = await addPartnerAlias({
      id: partnerFixture.id,
      input: { name: 'Cty An Phat' },
    });

    expect(partner.aliases).toEqual(['Cty An Phat']);
    expect(sent).toEqual({ id: partnerFixture.id, body: { name: 'Cty An Phat' } });
  });
});
