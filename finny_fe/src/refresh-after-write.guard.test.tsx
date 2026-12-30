import { EApiErrorCode } from '@finny/shared';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { useDeleteAccountMutation } from '@/features/account';
import { useDeleteRegulationMutation } from '@/features/accounting-policy';
import { useRejectApprovalMutation } from '@/features/approval';
import { pageCheckOptions, quietCheckOptions, sessionOptions } from '@/features/auth';
import { useDeleteMappingMutation } from '@/features/cash-flow-mapping';
import { useDeleteCashSourceMutation } from '@/features/cash-source';
import { useDeleteCurrencyMutation } from '@/features/currency';
import { useDeactivateDefaultAccountMutation } from '@/features/default-account';
import {
  useCancelEntryImportMutation,
  useCreateEntryImportMutation,
  useDeleteEntryImportMutation,
  usePostEntryImportMutation,
} from '@/features/entry-import';
import { useDeleteExpenseItemMutation } from '@/features/expense-item';
import {
  fiscalYearDefaultsOptions,
  useDeleteFiscalYearMutation,
  useRefreshFiscalYears,
} from '@/features/fiscal-year';
import {
  journalEntryCopyOptions,
  journalEntryKeys,
  useDeleteJournalEntryMutation,
} from '@/features/journal';
import { useDetachJournalFileMutation } from '@/features/journal-amend';
import { useUpdateMisaAccountMutation } from '@/features/misa-account';
import {
  misaOpenEntriesOptions,
  useCloseMisaPeriodMutation,
  useKeepMisaEntryMutation,
} from '@/features/misa-version';
import { useDeleteNumberingMutation } from '@/features/numbering-rule';
import { useDeletePartnerGroupMutation } from '@/features/partner';
import {
  useDeletePayrollImportMutation,
  usePostPayrollImportMutation,
} from '@/features/payroll-import';
import { useDeleteProjectMutation } from '@/features/project';
import { useDeleteReportLineAccountMutation } from '@/features/report-line';
import { useDeleteSampleEntryMutation } from '@/features/sample-entry';
import { useDeleteVoucherTypeMutation } from '@/features/voucher-type';
import { refreshAfterWrite } from '@/lib';
import {
  composeCancelledEntryImport,
  composePostedEntryImport,
  entryImportDraftDetailFixture,
  entryImportPartlyPostedDetailFixture,
  journalEntryNoAttachmentsFixture,
  madeEntryImportFixture,
  makeApprovalRequest,
  makeDefaultAccount,
  makeMisaAccount,
  misaClosingResultFixture,
  misaEntryDetailFixture,
  postedPayrollImportFixture,
  server,
} from '@/test-utils';

import type { QueryObserverOptions } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const OTHER = ['another-feature'];
const done = (): void => undefined;
const ref = { id: 'x', expectedUpdatedAt: '2027-01-05T02:00:00.000Z' };
const numberingRow = {
  voucherType: null,
  rules: [],
  lastIssuedNumber: null,
  lastIssued: null,
};

const write = <TVariables,>(
  name: string,
  useWrite: () => { mutate: (variables: TVariables) => void },
  variables: TVariables,
  answer?: object,
) => ({
  name,
  answer,
  useSend: () => {
    const { mutate } = useWrite();
    return () => mutate(variables);
  },
});

/** One write of each refresh the hooks have, and what the backend answers it (nothing: 204). */
const WRITES = [
  write('account', () => useDeleteAccountMutation(done), 'x'),
  write('regulation', () => useDeleteRegulationMutation(done), ref),
  write(
    'approval',
    () => useRejectApprovalMutation(done),
    { id: 'x', note: 'n' },
    makeApprovalRequest(),
  ),
  write('cash flow mapping', () => useDeleteMappingMutation(done), ref),
  write('cash source', () => useDeleteCashSourceMutation(done), ref),
  write('currency', () => useDeleteCurrencyMutation(done), { ...ref, code: 'x' }),
  write(
    'default account',
    () => useDeactivateDefaultAccountMutation(done),
    ref,
    makeDefaultAccount(),
  ),
  write(
    'import of entries',
    () => usePostEntryImportMutation(done),
    { id: 'x', version: 1, draftCount: 2, takenInCount: 0 },
    composePostedEntryImport(entryImportDraftDetailFixture),
  ),
  write('import of entries deleted', () => useDeleteEntryImportMutation(done), {
    id: 'x',
    version: 1,
    draftCount: 2,
    takenInCount: 0,
    keptInCount: 0,
  }),
  write(
    'import of entries made',
    () => useCreateEntryImportMutation(done),
    {
      checkId: 'x',
      choices: { misaAccounts: [], accounts: [], rows: [], merges: [], isLookupSaved: true },
    },
    madeEntryImportFixture,
  ),
  write(
    'import of entries cancelled',
    () => useCancelEntryImportMutation(done),
    {
      id: 'x',
      version: 1,
      draftCount: 1,
      postedCount: 2,
      takenInCount: 0,
      keptInCount: 0,
      reason: 'r',
    },
    composeCancelledEntryImport(entryImportPartlyPostedDetailFixture),
  ),
  write('expense item', () => useDeleteExpenseItemMutation(done), 'x'),
  write('fiscal year', () => useDeleteFiscalYearMutation(done), ref),
  write('period', () => ({ mutate: useRefreshFiscalYears() }), undefined),
  write('entry', () => useDeleteJournalEntryMutation(), { id: 'x', version: 1 }),
  write(
    'posted entry',
    () => useDetachJournalFileMutation(),
    { entryId: 'x', attachmentId: 'a', input: { reason: 'r', version: 1 } },
    journalEntryNoAttachmentsFixture,
  ),
  write(
    'MISA account',
    () => useUpdateMisaAccountMutation(done),
    { id: 'x', input: { ...ref, finnyAccountId: 'a' } },
    makeMisaAccount(),
  ),
  write(
    'entry of the MISA version',
    () => useKeepMisaEntryMutation({ onDone: done }),
    { id: 'x', read: { version: 1, originalChanges: 1 } },
    misaEntryDetailFixture,
  ),
  write(
    'closing of the MISA version',
    () => useCloseMisaPeriodMutation({ onDone: done }),
    { periodId: 'x', entries: [] },
    misaClosingResultFixture,
  ),
  write('numbering rule', () => useDeleteNumberingMutation(done), 'x', numberingRow),
  write(
    'payroll import',
    () => usePostPayrollImportMutation(),
    { id: 'x', version: 1 },
    postedPayrollImportFixture,
  ),
  write('partner group', () => useDeletePartnerGroupMutation(done), { id: 'x', updatedAt: '' }),
  write('payroll import deleted', () => useDeletePayrollImportMutation(), { id: 'x', version: 1 }),
  write('project', () => useDeleteProjectMutation(done), ref),
  write('report line', () => useDeleteReportLineAccountMutation(done), { ...ref, lineId: 'l' }),
  write('sample entry', () => useDeleteSampleEntryMutation(done), 'x'),
  write('voucher type', () => useDeleteVoucherTypeMutation(done), ref),
];

/** Runs `useSend` and gives the cache it writes on, with the data of another feature in it. */
const send = (useSend: () => () => unknown) => {
  const queryClient = new QueryClient();
  queryClient.setQueryData(OTHER, 'before');
  const { result } = renderHook(useSend, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
  act(() => {
    result.current();
  });
  return queryClient;
};

/** The reads of the app that a write must leave alone, whatever is on screen. */
const KEPT: {
  name: string;
  options: Pick<QueryObserverOptions, 'meta'> & { queryKey: readonly unknown[] };
}[] = [
  { name: 'E41 the session', options: sessionOptions },
  { name: 'E43 the copy a form is filled from', options: journalEntryCopyOptions(null) },
  { name: 'E44 the session check of a page', options: pageCheckOptions('visit') },
  { name: 'E44 the quiet session check', options: quietCheckOptions('visit') },
  { name: 'the defaults of the form of a year', options: fiscalYearDefaultsOptions() },
  { name: 'the entries a closing is ticked on', options: misaOpenEntriesOptions('x') },
];

describe('what a write leaves stale (FIN-02 US-08)', () => {
  it.each(WRITES)('R56 $name: a query of any other feature', async ({ useSend, answer }) => {
    server.use(
      http.all('*/api/backend/*', () =>
        answer ? HttpResponse.json(answer) : new HttpResponse(null, { status: 204 }),
      ),
    );
    const queryClient = send(useSend);

    await waitFor(() => expect(queryClient.getQueryState(OTHER)?.isInvalidated).toBe(true));
  });

  it('R57, E51 a refused write reads nothing of another feature again', async () => {
    const refused = vi.fn(() =>
      HttpResponse.json({ code: EApiErrorCode.JournalEntryChanged }, { status: 409 }),
    );
    server.use(http.all('*/api/backend/*', refused));
    const queryClient = send(() => {
      const { mutate } = useDeleteJournalEntryMutation();
      return () => mutate({ id: 'x', version: 1 });
    });
    const own = journalEntryKeys.overview();
    queryClient.setQueryData(own, 'before');

    await waitFor(() => expect(queryClient.getQueryState(own)?.isInvalidated).toBe(true));
    expect(queryClient.getQueryState(OTHER)?.isInvalidated).toBe(false);
  });

  it.each(KEPT)('$name on screen is not read again', async ({ options }) => {
    const queryClient = new QueryClient();
    const queryFn = vi.fn(() => 'after');
    const { queryKey, meta } = options;
    queryClient.setQueryData(queryKey, 'before');
    new QueryObserver(queryClient, { queryKey, queryFn, meta, staleTime: Infinity }).subscribe(
      done,
    );

    await refreshAfterWrite(queryClient);

    expect(queryFn).not.toHaveBeenCalled();
    expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(false);
  });

  it('E45 a query read once for good says that a write keeps it', () => {
    const files = import.meta.glob<string>('./features/*/queries.ts', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const count = (text: string, part: string): number => text.split(part).length - 1;
    const forgotten = Object.entries(files)
      .filter(
        ([, text]) => count(text, 'staleTime: Infinity') > count(text, 'meta: KEPT_AFTER_WRITE'),
      )
      .map(([file]) => file);

    expect(Object.keys(files).length).toBeGreaterThan(0);
    expect(forgotten).toEqual([]);
  });
});
