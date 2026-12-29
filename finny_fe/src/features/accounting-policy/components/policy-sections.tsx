import { isApiError, isReadLost } from '@/lib';

import { useControlSettingsQuery, usePolicyYearQuery } from '../hooks';
import { ControlSettingsSection } from './control-settings-section';
import { PolicyYearSection } from './policy-year-section';

import type { IAccountingPolicyScreenProps } from './accounting-policy-screen';

interface IPolicySectionsProps extends IAccountingPolicyScreenProps {
  company: string;
  fiscalYearId: string;
}

/**
 * The choices of a year and, below, the settings of the company. Each part says by itself why it
 * is not here, but a connection lost for both is said once (MSG-CHUNG-35).
 */
export const PolicySections = ({ fiscalYearId, ...props }: IPolicySectionsProps) => {
  const year = usePolicyYearQuery(fiscalYearId);
  const settings = useControlSettingsQuery();

  if (!year.data && !settings.data && isReadLost(year) && isReadLost(settings)) {
    // Offline, neither was sent: the placeholder says so and asks for both again.
    if (year.isPending && settings.isPending) return props.loading;
    return props.renderError({
      onRetry: () => {
        void year.refetch();
        void settings.refetch();
      },
      requestId: isApiError(year.error) ? year.error.requestId : undefined,
    });
  }
  return (
    <>
      {/* The key drops what was typed for another year. */}
      <PolicyYearSection key={fiscalYearId} fiscalYearId={fiscalYearId} {...props} />
      <ControlSettingsSection {...props} />
    </>
  );
};
