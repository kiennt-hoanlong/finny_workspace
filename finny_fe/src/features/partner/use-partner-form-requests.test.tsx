import { fireEvent, screen, waitFor } from '@testing-library/react';

import {
  answerAliases,
  partnerFixture,
  partnerPageFixture,
  renderWithProviders,
} from '@/test-utils';

import { partnerKeys } from './queries';
import { useAddPartnerAliasMutation } from './use-partner-form-requests';

import type { IPartnerWithSavedAlias } from '@finny/shared';

const ALIAS = 'Minh An Vật Tư';
const { id } = partnerFixture;

interface IAliasProbeProps {
  onDone: (used: IPartnerWithSavedAlias) => void;
}

/** A form as "Dùng đối tác này" keeps the name typed on it. */
const AliasProbe = ({ onDone }: IAliasProbeProps) => {
  const addition = useAddPartnerAliasMutation(onDone);
  const onClick = () => {
    addition.mutate({ id, input: { name: ALIAS } });
  };
  return (
    <button onClick={onClick} type="button">
      use
    </button>
  );
};

describe('useAddPartnerAliasMutation', () => {
  it('has the partner lists read again, and keeps the partner without what was saved', async () => {
    answerAliases();
    const onDone = vi.fn<(used: IPartnerWithSavedAlias) => void>();
    const { queryClient } = renderWithProviders(<AliasProbe onDone={onDone} />);
    const listKey = partnerKeys.list({ page: 1 });
    queryClient.setQueryData(listKey, partnerPageFixture);

    fireEvent.click(screen.getByRole('button', { name: 'use' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    // A search finds the partner by the name just kept.
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true);
    const partner = { ...partnerFixture, aliases: [...partnerFixture.aliases, ALIAS] };
    expect(onDone).toHaveBeenCalledWith({ ...partner, savedAlias: ALIAS });
    // The page of the partner opens at once with it, and knows of no save.
    expect(queryClient.getQueryData(partnerKeys.detail(id))).toStrictEqual(partner);
  });
});
