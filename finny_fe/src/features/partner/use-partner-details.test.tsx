import { EPartnerStatus } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { EMPTY_HISTORY_RANGE } from '@/features/record-history';
import {
  bankFixture,
  composeHistoryPage,
  partnerBankAccountFixture,
  partnerCompanySettingFixture,
  partnerFixture,
  partnerHistoryFixtures,
  server,
} from '@/test-utils';

import { useUpdatePartnerMutation } from './hooks';
import {
  useCreatePartnerBankAccountMutation,
  useDeletePartnerBankAccountMutation,
  useUpdatePartnerBankAccountMutation,
} from './use-partner-bank-accounts';
import { useUpdatePartnerCompanySettingMutation } from './use-partner-company-settings';
import {
  usePartnerHistoryQuery,
  useRemovePartnerAliasMutation,
  useRemovePartnerOldCodeMutation,
} from './use-partner-details';

import type { ReactNode } from 'react';

const partnerId = partnerFixture.id;
const account = { partnerId, accountId: partnerBankAccountFixture.id };
const companyId = partnerCompanySettingFixture.company.id;
const accountInput = {
  bankId: bankFixture.id,
  accountNo: '0011004567890',
  accountHolder: 'An Phat',
};

const write = <TVariables,>(
  name: string,
  useWrite: (onDone: () => void) => { mutate: (variables: TVariables) => void },
  variables: TVariables,
) => ({
  name,
  useSend: (onDone: () => void) => {
    const { mutate } = useWrite(onDone);
    return () => mutate(variables);
  },
});

/** Every write of the partner page that leaves a line in the history of the partner. */
const WRITES = [
  write('the partner is edited', useUpdatePartnerMutation, {
    id: partnerId,
    input: { phone: '0243 110 4010' },
  }),
  write('the partner is put out of use', useUpdatePartnerMutation, {
    id: partnerId,
    input: { status: EPartnerStatus.Inactive },
  }),
  write('a bank account is added', useCreatePartnerBankAccountMutation, {
    partnerId,
    input: accountInput,
  }),
  write('a bank account is edited', useUpdatePartnerBankAccountMutation, {
    ...account,
    input: { isDefault: true },
  }),
  write('a bank account is deleted', useDeletePartnerBankAccountMutation, account),
  write('a setting is saved', useUpdatePartnerCompanySettingMutation, {
    partnerId,
    companyId,
    input: { receivableCreditDays: 45 },
  }),
  write('an alias is deleted', useRemovePartnerAliasMutation, {
    id: partnerId,
    input: { name: 'Cty An Phat' },
  }),
  write('an old code is deleted', useRemovePartnerOldCodeMutation, {
    id: partnerId,
    input: { code: 'DT00131' },
  }),
];

describe('the history of the partner page', () => {
  it.each(WRITES)('is read again once $name, which does not wait for it', async ({ useSend }) => {
    let reads = 0;
    server.use(
      http.get('*/partners/:id/history', async () => {
        reads += 1;
        if (reads > 1) await delay('infinite');
        return HttpResponse.json(composeHistoryPage(partnerHistoryFixtures));
      }),
    );
    const onDone = vi.fn();
    const queryClient = new QueryClient();
    const { result } = renderHook(
      () => ({
        history: usePartnerHistoryQuery(partnerId, EMPTY_HISTORY_RANGE),
        send: useSend(onDone),
      }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      },
    );
    await waitFor(() => expect(result.current.history.isSuccess).toBe(true));

    act(() => {
      result.current.send();
    });

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(reads).toBe(2));
    expect(result.current.history.isRefetching).toBe(true);
  });
});
