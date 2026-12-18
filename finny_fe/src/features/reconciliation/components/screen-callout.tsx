import { Callout } from '@mindra-ui';

import { useScreenCallout } from './use-screen-callout';

import type { IReconciliationRunDetail } from '@finny/shared';

import type { TRecalculation } from '../use-recalculation';

interface IScreenCalloutProps {
  recalculation: Pick<TRecalculation, 'error' | 'watchedRun'>;
  /** The run on screen, on the tab of the runs. */
  run?: IReconciliationRunDetail;
}

/** The notice at the top of a tab; nothing when there is nothing to say. */
export const ScreenCallout = ({ recalculation, run }: IScreenCalloutProps) => {
  const callout = useScreenCallout(recalculation, run);
  if (!callout) return null;
  return (
    <Callout title={callout.title} tone={callout.tone}>
      {callout.body}
    </Callout>
  );
};
