import { EApiErrorCode, EPartnerKind, EPartnerSource } from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { ApiContractError, hasErrorCode } from '@/lib';
import {
  bankFixture,
  composeHistoryPage,
  internalCompanyFixture,
  partnerAliasFixtures,
  partnerBankAccountFixture,
  partnerCodeChangeSummaryFixtures,
  partnerCompanySettingFixture,
  partnerDuplicateSuggestionFixtures,
  partnerExportRowFixture,
  partnerFixture,
  partnerGroupFixture,
  partnerGroupPageFixture,
  partnerHistoryFixtures,
  partnerPageFixture,
  partnerProvenanceFixture,
  server,
} from '@/test-utils';

import {
  addPartnerAlias,
  checkPartnerCode,
  createPartner,
  createPartnerBankAccount,
  deletePartner,
  deletePartnerBankAccount,
  deletePartnerGroup,
  exportPartners,
  findPartnerDuplicates,
  getBanks,
  getInternalCompanies,
  getPartnerAliases,
  getPartnerBankAccounts,
  getPartnerById,
  getPartnerCodeChanges,
  getPartnerCompanySettings,
  getPartnerGroups,
  getPartnerHistory,
  getPartnerProvenance,
  getPartners,
  partnerOfSave,
  removePartnerAlias,
  removePartnerOldCode,
  revealPartnerNumbers,
  updatePartner,
  updatePartnerBankAccount,
  updatePartnerCompanySetting,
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

  it('sends only the page for an empty filter', async () => {
    const sent = captureQuery('*/partner-groups', partnerGroupPageFixture);

    await expect(getPartnerGroups({})).resolves.toEqual(partnerGroupPageFixture.items);
    expect(sent()).toEqual({ page: '1', limit: '100' });
  });

  it('reads every page of the groups, in their order', async () => {
    const asked: Record<string, string>[] = [];
    server.use(
      http.get('*/partner-groups', ({ request }) => {
        const query = Object.fromEntries(new URL(request.url).searchParams);
        asked.push(query);
        return HttpResponse.json({
          items: [{ ...partnerGroupFixture, id: `pg-${query.page}`, code: `N${query.page}` }],
          meta: { page: Number(query.page), limit: 100, total: 201, totalPages: 3 },
        });
      }),
    );

    const groups = await getPartnerGroups({ isActive: true });

    expect(groups.map(({ code }) => code)).toEqual(['N1', 'N2', 'N3']);
    expect(asked).toEqual(
      ['1', '2', '3'].map((page) => ({ page, limit: '100', isActive: 'true' })),
    );
  });

  it('deletes a group as it was read: the backend refuses once it changed since', async () => {
    let address: URL | undefined;
    server.use(
      http.delete('*/partner-groups/:id', ({ request }) => {
        address = new URL(request.url);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await deletePartnerGroup(partnerGroupFixture);

    expect(address?.pathname).toBe(`/api/backend/partner-groups/${partnerGroupFixture.id}`);
    expect(address?.searchParams.get('expectedUpdatedAt')).toBe(partnerGroupFixture.updatedAt);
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

  it('answers a save with the merge suggestions it made, and none from a backend without them', async () => {
    const made = {
      id: 'ms-1',
      other: { id: 'pt-2', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' },
    };
    server.use(
      http.post('*/partners', () =>
        HttpResponse.json({ ...partnerFixture, createdMergeSuggestions: [made] }, { status: 201 }),
      ),
      http.patch('*/partners/:id', () => HttpResponse.json(partnerFixture)),
    );

    const created = await createPartner({ code: 'NCC0001', name: 'An Phat' });
    const updated = await updatePartner({ id: partnerFixture.id, input: { name: 'Renamed' } });

    expect(created).toEqual({ ...partnerFixture, createdMergeSuggestions: [made] });
    expect(updated).toEqual({ ...partnerFixture, createdMergeSuggestions: [] });
    // The page keeps the partner alone.
    expect(partnerOfSave(created)).toEqual(partnerFixture);
  });

  it('asks for the duplicates of the form with a POST, numbers in the body', async () => {
    let sent: unknown;
    server.use(
      http.post('*/partners/duplicate-suggestions', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(partnerDuplicateSuggestionFixtures);
      }),
    );

    const suggestions = await findPartnerDuplicates({
      name: 'Cty Minh An',
      kind: EPartnerKind.Organization,
      taxCode: '0101234567',
    });

    expect(suggestions).toEqual(partnerDuplicateSuggestionFixtures);
    expect(sent).toEqual({
      name: 'Cty Minh An',
      kind: EPartnerKind.Organization,
      taxCode: '0101234567',
    });
  });

  it('asks whether a code is taken, with the code in the query string', async () => {
    const answer = { code: 'NCC-01', isTaken: true };
    const sent = captureQuery('*/partners/code-check', answer);

    expect(await checkPartnerCode('NCC-01')).toEqual(answer);
    expect(sent()).toEqual({ code: 'NCC-01' });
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

  it('adds a name to the partner it names, and answers with the partner and the name added', async () => {
    const named = { ...partnerFixture, aliases: ['Cty An Phat'] };
    let sent: { id: unknown; body: unknown } | undefined;
    server.use(
      http.post('*/partners/:id/aliases', async ({ params, request }) => {
        sent = { id: params.id, body: await request.json() };
        return HttpResponse.json({ ...named, savedAlias: 'Cty An Phat' });
      }),
    );

    const partner = await addPartnerAlias({
      id: partnerFixture.id,
      input: { name: 'Cty An Phat' },
    });

    expect(partner).toEqual({ ...named, savedAlias: 'Cty An Phat' });
    // The page of the partner keeps the partner alone.
    expect(partnerOfSave(partner)).toEqual(named);
    expect(sent).toEqual({ id: partnerFixture.id, body: { name: 'Cty An Phat' } });
  });

  it('claims no name added when the backend of the release before does not say', async () => {
    server.use(http.post('*/partners/:id/aliases', () => HttpResponse.json(partnerFixture)));

    await expect(
      addPartnerAlias({ id: partnerFixture.id, input: { name: 'Cty An Phat' } }),
    ).resolves.toMatchObject({ savedAlias: null });
  });

  it('removes an alias by its name, and deletes a partner at its own path', async () => {
    const calls: { method: string; path: string; body: unknown }[] = [];
    server.use(
      http.post('*/partners/:id/aliases/remove', async ({ request }) => {
        calls.push({
          method: request.method,
          path: new URL(request.url).pathname,
          body: await request.json(),
        });
        return HttpResponse.json({ ...partnerFixture, aliases: [] });
      }),
      http.delete('*/partners/:id', ({ request }) => {
        calls.push({ method: request.method, path: new URL(request.url).pathname, body: null });
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const partner = await removePartnerAlias({
      id: partnerFixture.id,
      input: { name: 'Cty An Phat' },
    });
    await expect(deletePartner(partnerFixture.id)).resolves.toBeUndefined();

    expect(partner.aliases).toEqual([]);
    expect(calls).toEqual([
      {
        method: 'POST',
        path: expect.stringMatching(new RegExp(`/partners/${partnerFixture.id}/aliases/remove$`)),
        body: { name: 'Cty An Phat' },
      },
      {
        method: 'DELETE',
        path: expect.stringMatching(new RegExp(`/partners/${partnerFixture.id}$`)),
        body: null,
      },
    ]);
  });

  it('takes an old code off at the path of the partner', async () => {
    let sent: unknown;
    server.use(
      http.post('*/partners/:id/old-codes/remove', async ({ params, request }) => {
        sent = [params.id, await request.json()];
        return HttpResponse.json(partnerFixture);
      }),
    );

    await expect(removePartnerOldCode({ id: 'pt/1', input: { code: 'DT00131' } })).resolves.toEqual(
      partnerFixture,
    );
    expect(sent).toEqual(['pt/1', { code: 'DT00131' }]);
  });

  it('reads each section of the partner page at the path of the partner', async () => {
    const paths: string[] = [];
    const answer = (section: string, body: object) =>
      http.get(`*/partners/:id/${section}`, ({ request }) => {
        paths.push(new URL(request.url).pathname);
        return HttpResponse.json(body);
      });
    server.use(
      answer('aliases', partnerAliasFixtures),
      answer('provenance', partnerProvenanceFixture),
      answer('code-changes', partnerCodeChangeSummaryFixtures),
    );

    expect(await getPartnerAliases('pt/1')).toEqual(partnerAliasFixtures);
    expect(await getPartnerProvenance('pt/1')).toEqual(partnerProvenanceFixture);
    expect(await getPartnerCodeChanges('pt/1')).toEqual(partnerCodeChangeSummaryFixtures);

    expect(paths).toEqual(
      ['aliases', 'provenance', 'code-changes'].map(
        (section) => `/api/backend/partners/pt%2F1/${section}`,
      ),
    );
  });

  it('asks for a page of the history between two days, cut out of what was there', async () => {
    const page = composeHistoryPage(partnerHistoryFixtures);
    const sent = captureQuery('*/partners/:id/history', page);

    const answer = await getPartnerHistory(
      partnerFixture.id,
      { from: '2027-01-01', to: '2027-01-31' },
      { page: 2, limit: 20, upTo: '9-0' },
    );

    expect(answer).toEqual(page);
    expect(sent()).toEqual({
      page: '2',
      limit: '20',
      upTo: '9-0',
      from: '2027-01-01',
      to: '2027-01-31',
    });
  });

  it('refuses a history with a field the page has no name for', async () => {
    const [entry] = partnerHistoryFixtures;
    server.use(
      http.get('*/partners/:id/history', () =>
        HttpResponse.json({
          ...composeHistoryPage(partnerHistoryFixtures),
          items: [{ ...entry, changes: [{ field: 'secret', before: null, after: 'x' }] }],
        }),
      ),
    );

    await expect(
      getPartnerHistory(partnerFixture.id, { from: null, to: null }, { page: 1, limit: 20 }),
    ).rejects.toBeInstanceOf(ApiContractError);
  });

  it('exports the partners under the filters of the list, by a POST without pages', async () => {
    let sent: { method: string; search: string } | undefined;
    server.use(
      http.post('*/partners/export', ({ request }) => {
        sent = { method: request.method, search: new URL(request.url).search };
        return HttpResponse.json([partnerExportRowFixture]);
      }),
    );

    const rows = await exportPartners({
      q: ' Sao Mai ',
      isSupplier: true,
      createdFrom: '2027-01-01',
      createdTo: '2027-01-31',
    });

    expect(sent).toEqual({
      method: 'POST',
      search: '?isSupplier=true&createdFrom=2027-01-01&createdTo=2027-01-31&q=Sao+Mai',
    });
    expect(rows).toEqual([partnerExportRowFixture]);
  });

  it('reads the rows of "Thiết lập theo pháp nhân", and saves one company by a PUT', async () => {
    let sent: { method: string; path: string; body: unknown } | undefined;
    server.use(
      http.put('*/partners/:id/company-settings/:companyId', async ({ request }) => {
        sent = {
          method: request.method,
          path: new URL(request.url).pathname,
          body: await request.json(),
        };
        return HttpResponse.json(partnerCompanySettingFixture);
      }),
    );

    expect(await getPartnerCompanySettings(partnerFixture.id)).toEqual([
      partnerCompanySettingFixture,
    ]);
    const saved = await updatePartnerCompanySetting({
      partnerId: partnerFixture.id,
      companyId: partnerCompanySettingFixture.company.id,
      input: { receivableAccountCode: '1311', receivableCreditDays: 45 },
    });

    expect(sent).toEqual({
      method: 'PUT',
      path: `/api/backend/partners/${partnerFixture.id}/company-settings/${partnerCompanySettingFixture.company.id}`,
      body: { receivableAccountCode: '1311', receivableCreditDays: 45 },
    });
    expect(saved).toEqual(partnerCompanySettingFixture);
  });

  it('reveals the numbers of the partner it names, by a POST', async () => {
    let method: string | undefined;
    server.use(
      http.post('*/partners/:id/reveal', ({ request }) => {
        method = request.method;
        return HttpResponse.json({
          identityNo: '001090012345',
          otherIdentityNos: [],
          taxCode: null,
          bankAccounts: [{ id: partnerBankAccountFixture.id, accountNo: '0011004567890' }],
        });
      }),
    );

    const numbers = await revealPartnerNumbers(partnerFixture.id);

    expect(method).toBe('POST');
    expect(numbers.identityNo).toBe('001090012345');
    expect(numbers.bankAccounts).toEqual([
      { id: partnerBankAccountFixture.id, accountNo: '0011004567890' },
    ]);
  });

  it('reads the banks, and the bank accounts of the partner it names', async () => {
    let partnerId: unknown;
    server.use(
      http.get('*/partners/:id/bank-accounts', ({ params }) => {
        partnerId = params.id;
        return HttpResponse.json([partnerBankAccountFixture]);
      }),
    );

    await expect(getBanks()).resolves.toEqual([bankFixture]);
    await expect(getInternalCompanies()).resolves.toEqual([internalCompanyFixture]);
    await expect(getPartnerBankAccounts(partnerFixture.id)).resolves.toEqual([
      partnerBankAccountFixture,
    ]);
    expect(partnerId).toBe(partnerFixture.id);
  });

  it('adds a bank account to the partner, and changes or removes it at its own path', async () => {
    const sent: unknown[] = [];
    server.use(
      http.post('*/partners/:id/bank-accounts', async ({ params, request }) => {
        sent.push(['POST', params.id, await request.json()]);
        return HttpResponse.json(partnerBankAccountFixture, { status: 201 });
      }),
      http.patch('*/partners/:id/bank-accounts/:accountId', async ({ params, request }) => {
        sent.push(['PATCH', params.id, params.accountId, await request.json()]);
        const changed = { ...partnerBankAccountFixture, isDefault: false, hasPostedEntry: true };
        return HttpResponse.json(changed);
      }),
      http.delete('*/partners/:id/bank-accounts/:accountId', ({ params }) => {
        sent.push(['DELETE', params.id, params.accountId]);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const input = { bankId: bankFixture.id, accountNo: '0011004567890', accountHolder: 'An Phat' };
    const account = { partnerId: partnerFixture.id, accountId: partnerBankAccountFixture.id };

    const added = await createPartnerBankAccount({ partnerId: partnerFixture.id, input });
    const changed = await updatePartnerBankAccount({ ...account, input: { isDefault: false } });
    await expect(deletePartnerBankAccount(account)).resolves.toBeUndefined();

    // The backend of the release before says nothing of the books.
    expect(added.hasPostedEntry).toBe(false);
    expect(changed).toMatchObject({ isDefault: false, hasPostedEntry: true });
    expect(sent).toEqual([
      ['POST', partnerFixture.id, input],
      ['PATCH', partnerFixture.id, partnerBankAccountFixture.id, { isDefault: false }],
      ['DELETE', partnerFixture.id, partnerBankAccountFixture.id],
    ]);
  });
});
