import { EApiErrorCode, EPartnerImportRowAction } from '@finny/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';

import { hasErrorCode } from '@/lib';
import { partnerImportPendingRowPageFixture, renderWithProviders, server } from '@/test-utils';

import { partnerGroupKeys, partnerMergeSuggestionKeys } from './queries';
import { useResolvePartnerImportRowMutation } from './use-partner-import-resolve';
import { usePartnerImportPendingCountQuery } from './use-partner-imports';

import type { IPartnerImportDecided } from './import-pending';

const [ROW] = partnerImportPendingRowPageFixture.items;

const Probe = ({ onDone }: { onDone: (decided: IPartnerImportDecided) => void }) => {
  const pending = usePartnerImportPendingCountQuery();
  const resolve = useResolvePartnerImportRowMutation(onDone);
  const onClick = () => {
    if (!ROW) throw new Error('The fixtures hold a pending row');
    resolve.mutate({ row: ROW, input: { action: EPartnerImportRowAction.CreateNew } });
  };
  return (
    <>
      <p>{`waiting ${pending.data}`}</p>
      <button disabled={resolve.isPending} onClick={onClick} type="button">
        resolve
      </button>
      <p role="alert">
        {hasErrorCode(resolve.error, EApiErrorCode.PartnerImportRowDecided) ? 'decided' : ''}
      </p>
    </>
  );
};

/** Answers the rows waiting, `after` once the first answer was given; counts the reads. */
const answerRows = (after: () => Promise<Response>): (() => number) => {
  let reads = 0;
  server.use(
    http.get('*/partner-import-rows/pending', async () => {
      reads += 1;
      return reads === 1 ? HttpResponse.json(partnerImportPendingRowPageFixture) : after();
    }),
  );
  return () => reads;
};

/** A row someone else decided first. */
const refuse = (): void =>
  server.use(
    http.post('*/partner-import-rows/:id/resolve', () =>
      HttpResponse.json({ code: EApiErrorCode.PartnerImportRowDecided }, { status: 409 }),
    ),
  );

const renderProbe = async () => {
  const onDone = vi.fn<(decided: IPartnerImportDecided) => void>();
  const view = renderWithProviders(<Probe onDone={onDone} />);
  await screen.findByText('waiting 1');
  return { ...view, onDone };
};

const resolveRow = () => fireEvent.click(screen.getByRole('button', { name: 'resolve' }));

describe('useResolvePartnerImportRowMutation', () => {
  it('reads the rows waiting again, then tells what was decided of which row', async () => {
    const { promise, resolve } = Promise.withResolvers<Response>();
    const reads = answerRows(async () => promise);
    const { onDone } = await renderProbe();

    resolveRow();
    await waitFor(() => expect(reads()).toBe(2));
    expect(onDone).not.toHaveBeenCalled();
    // One choice at a time: the row read before the choice is still on screen.
    expect(screen.getByRole('button', { name: 'resolve' })).toBeDisabled();
    const { meta } = partnerImportPendingRowPageFixture;
    act(() => resolve(HttpResponse.json({ items: [], meta: { ...meta, total: 0 } })));

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledExactlyOnceWith({
        row: expect.objectContaining({ partner: expect.objectContaining({ code: 'DT00131' }) }),
        run: ROW?.import,
        action: EPartnerImportRowAction.CreateNew,
      }),
    );
    expect(await screen.findByText('waiting 0')).toBeInTheDocument();
  });

  it('makes stale what the partner added shows elsewhere: the merge suggestions, the groups', async () => {
    const { queryClient, onDone } = await renderProbe();
    const elsewhere = [partnerMergeSuggestionKeys.all, partnerGroupKeys.all];
    elsewhere.forEach((queryKey) => queryClient.setQueryData(queryKey, 'before'));

    resolveRow();

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    elsewhere.forEach((queryKey) =>
      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true),
    );
  });

  it('tells a refusal at once, while the rows are read again', async () => {
    refuse();
    const reads = answerRows(async () => {
      await delay('infinite');
      return HttpResponse.json();
    });
    const { onDone } = await renderProbe();

    resolveRow();

    expect(await screen.findByText('decided')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'resolve' })).toBeEnabled();
    await waitFor(() => expect(reads()).toBe(2));
    expect(onDone).not.toHaveBeenCalled();
  });
});
