import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import {
  partnerBankAccountFixture,
  partnerFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import { usePartnerQuery } from './hooks';
import {
  useDeletePartnerBankAccountMutation,
  usePartnerBankAccountsQuery,
} from './use-partner-bank-accounts';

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

/** Answers the next deletes of an account with `status` and the error `code`. */
const failDeletes = (status: number, code: EApiErrorCode) =>
  server.use(
    http.delete('*/partners/:id/bank-accounts/:accountId', () =>
      HttpResponse.json({ code }, { status }),
    ),
  );

const partnerId = partnerFixture.id;

const DeleteProbe = () => {
  const partner = usePartnerQuery(partnerId);
  const accounts = usePartnerBankAccountsQuery(partnerId);
  const remove = useDeletePartnerBankAccountMutation(vi.fn());
  const onClick = () => remove.mutate({ partnerId, accountId: partnerBankAccountFixture.id });
  return (
    <>
      <p>{partner.data?.status}</p>
      <p>{accounts.isSuccess ? `accounts ${accounts.data.length}` : ''}</p>
      <button onClick={onClick} type="button">
        delete
      </button>
      <p role="alert">{remove.isError ? 'failed' : ''}</p>
    </>
  );
};

/** Shows the partner and its accounts, then deletes the account. */
const renderAndDelete = async () => {
  renderWithProviders(<DeleteProbe />);
  await screen.findByText(EPartnerStatus.Active);
  await screen.findByText('accounts 1');
  fireEvent.click(screen.getByRole('button', { name: 'delete' }));
  expect(await screen.findByText('failed')).toBeInTheDocument();
};

describe('partner bank account hooks', () => {
  it('reads the accounts again when a write fails, the list being out of date', async () => {
    const accountReads = countGets('*/partners/:id/bank-accounts');
    const partnerReads = countGets('*/partners/:id');
    failDeletes(404, EApiErrorCode.NotFound);

    await renderAndDelete();

    await waitFor(() => expect(accountReads()).toBe(2));
    expect(partnerReads()).toBe(1);
  });

  it('tells the failure at once, while the accounts are still being read again', async () => {
    let reads = 0;
    server.use(
      http.get('*/partners/:id/bank-accounts', async () => {
        reads += 1;
        if (reads > 1) await delay('infinite');
      }),
    );
    failDeletes(404, EApiErrorCode.NotFound);

    await renderAndDelete();

    await waitFor(() => expect(reads).toBe(2));
  });

  it('reads the partner again when it was merged meanwhile', async () => {
    const accountReads = countGets('*/partners/:id/bank-accounts');
    const partnerReads = countGets('*/partners/:id');
    failDeletes(409, EApiErrorCode.PartnerMerged);

    await renderAndDelete();

    await waitFor(() => expect(partnerReads()).toBe(2));
    await waitFor(() => expect(accountReads()).toBe(2));
  });
});
