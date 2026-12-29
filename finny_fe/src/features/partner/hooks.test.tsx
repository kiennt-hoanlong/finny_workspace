import { EApiErrorCode, EPartnerMergeSuggestionStatus } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  partnerCodeChangeFixture,
  partnerFixture,
  partnerGroupPageFixture,
  partnerMergeSuggestionPageFixture,
  partnerPageFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import { useDeletePartnerMutation, usePartnerQuery, useUpdatePartnerMutation } from './hooks';
import {
  partnerCodeChangeKeys,
  partnerGroupKeys,
  partnerKeys,
  partnerMergeSuggestionKeys,
} from './queries';
import { usePartnerBankAccountsQuery } from './use-partner-bank-accounts';
import { usePartnerCompanySettingsQuery } from './use-partner-company-settings';

import type { QueryClient, QueryKey } from '@tanstack/react-query';

const partnerId = partnerFixture.id;

/** Counts the GETs to `path`, leaving the answer to the default handler. */
const countGets = (path: string): (() => number) => {
  let count = 0;
  server.use(
    http.get(path, () => {
      count += 1;
    }),
  );
  return () => count;
};

const mergeSuggestionsKey = partnerMergeSuggestionKeys.list({
  status: EPartnerMergeSuggestionStatus.Pending,
});

/** The lists a deleted partner was in, as pages opened before left them in the cache. */
const lists: [QueryKey, unknown][] = [
  [partnerKeys.list({ page: 1 }), partnerPageFixture],
  [partnerGroupKeys.list({ isActive: true }), partnerGroupPageFixture.items],
  [mergeSuggestionsKey, partnerMergeSuggestionPageFixture],
  [partnerCodeChangeKeys.waitingForMe(), [partnerCodeChangeFixture]],
];

/** Whether each of `lists` is marked to be read again when a page shows it next. */
const listsInvalidated = (queryClient: QueryClient): (boolean | undefined)[] =>
  lists.map(([queryKey]) => queryClient.getQueryState(queryKey)?.isInvalidated);

/** Answers the DELETE of the partner: 204 without `code`, the refusal `code` with it. */
const answerDeletion = (status: number, code?: EApiErrorCode): void => {
  server.use(
    http.delete('*/partners/:id', () =>
      code ? HttpResponse.json({ code }, { status }) : new HttpResponse(null, { status }),
    ),
  );
};

/** The page of the partner as it is deleted: its accounts and settings are on screen. */
const DeleteProbe = () => {
  const accounts = usePartnerBankAccountsQuery(partnerId);
  const settings = usePartnerCompanySettingsQuery(partnerId);
  const deletion = useDeletePartnerMutation(vi.fn());
  const isRead = accounts.isSuccess && settings.isSuccess;
  return (
    <>
      <p>{isRead ? 'read' : ''}</p>
      <button onClick={() => deletion.mutate(partnerId)} type="button">
        delete
      </button>
      <p>{deletion.isIdle ? '' : `deletion ${deletion.status}`}</p>
    </>
  );
};

/**
 * Shows the page of the partner, with the partner and `lists` in the cache, deletes it, and
 * waits until the deletion ends as `outcome` and nothing is being read.
 */
const renderAndDelete = async (outcome: 'success' | 'error') => {
  const accountReads = countGets('*/partners/:id/bank-accounts');
  const settingReads = countGets('*/partners/:id/company-settings');
  const { queryClient } = renderWithProviders(<DeleteProbe />);
  queryClient.setQueryData(partnerKeys.detail(partnerId), partnerFixture);
  lists.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
  await screen.findByText('read');

  fireEvent.click(screen.getByRole('button', { name: 'delete' }));

  await screen.findByText(`deletion ${outcome}`);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  return { queryClient, accountReads, settingReads };
};

/** The partner and its company settings on screen, as its page shows them, and its edit form. */
const UpdateProbe = () => {
  const partner = usePartnerQuery(partnerId);
  const settings = usePartnerCompanySettingsQuery(partnerId);
  const update = useUpdatePartnerMutation();
  const onClick = () => update.mutate({ id: partnerId, input: { payableCreditDays: 45 } });
  return (
    <>
      <p>{partner.isSuccess && settings.isSuccess ? 'read' : ''}</p>
      <button onClick={onClick} type="button">
        save
      </button>
      <p>{update.isSuccess ? 'saved' : ''}</p>
      <p>{update.isError ? 'refused' : ''}</p>
    </>
  );
};

describe('useDeletePartnerMutation', () => {
  it.each([
    ['it is deleted', 204, undefined, 'success'],
    ['it was gone already', 404, EApiErrorCode.NotFound, 'error'],
  ] as const)(
    'drops the partner and has the lists it was in read again once %s',
    async (_case, status, code, outcome) => {
      answerDeletion(status, code);

      const { queryClient, accountReads, settingReads } = await renderAndDelete(outcome);

      expect(queryClient.getQueryState(partnerKeys.detail(partnerId))).toBeUndefined();
      expect(listsInvalidated(queryClient)).toEqual([true, true, true, true]);
      // The page of a partner gone leaves: what it showed is not read again into a 404.
      expect(accountReads()).toBe(1);
      expect(settingReads()).toBe(1);
    },
  );

  it('leaves the cache as it was when the deletion is refused', async () => {
    answerDeletion(409, EApiErrorCode.PartnerInConfirmedMerge);

    const { queryClient } = await renderAndDelete('error');

    expect(queryClient.getQueryData(partnerKeys.detail(partnerId))).toEqual(partnerFixture);
    expect(listsInvalidated(queryClient)).toEqual([false, false, false, false]);
  });
});

describe('useUpdatePartnerMutation', () => {
  it('reads the company settings on screen again, and the merge suggestions', async () => {
    const settingReads = countGets('*/partners/:id/company-settings');
    const { queryClient } = renderWithProviders(<UpdateProbe />);
    queryClient.setQueryData(mergeSuggestionsKey, partnerMergeSuggestionPageFixture);
    await screen.findByText('read');

    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await screen.findByText('saved');
    // A company that saved no terms applies the partner's own (QT-09).
    await waitFor(() => expect(settingReads()).toBe(2));
    // Every change looks for duplicates again.
    expect(queryClient.getQueryState(mergeSuggestionsKey)?.isInvalidated).toBe(true);
  });

  it.each([
    { since: 'saved by someone since', code: EApiErrorCode.RecordChanged, reads: 2 },
    // Its new state would take the place of the form, and of what the form says.
    { since: 'merged since', code: EApiErrorCode.PartnerMerged, reads: 1 },
    { since: 'deleted since', code: EApiErrorCode.RecordRemoved, reads: 1 },
    { since: 'not there', code: EApiErrorCode.NotFound, reads: 1 },
  ])(
    'after a refusal, reads a partner $since again: at once, or when a page next opens it',
    async ({ code, reads }) => {
      const partnerReads = countGets('*/partners/:id');
      server.use(http.patch('*/partners/:id', () => HttpResponse.json({ code }, { status: 409 })));
      const { queryClient } = renderWithProviders(<UpdateProbe />);
      await screen.findByText('read');

      fireEvent.click(screen.getByRole('button', { name: 'save' }));

      await screen.findByText('refused');
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(partnerReads()).toBe(reads);
      const state = queryClient.getQueryState(partnerKeys.detail(partnerId));
      expect(state?.isInvalidated).toBe(reads === 1);
    },
  );
});
