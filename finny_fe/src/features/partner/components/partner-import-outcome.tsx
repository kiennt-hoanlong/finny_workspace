import { useEffect, useRef } from 'react';

import { Callout } from '@mindra-ui';

import type { ComponentProps } from 'react';

type TPartnerImportOutcomeProps = Omit<ComponentProps<typeof Callout>, 'ref' | 'tabIndex'>;

/**
 * The outcome of what the user just did, such as a choice above the cards (UC 4.6 step 6). It
 * takes the focus as it appears: the card the focus was in may have left the list, the outcome is
 * scrolled into view, and a screen reader reads it out.
 */
export const PartnerImportOutcome = (props: TPartnerImportOutcomeProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    ref.current?.focus();
  }, []);

  return <Callout ref={ref} tabIndex={-1} {...props} />;
};
