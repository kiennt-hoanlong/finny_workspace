import { EPartnerCodeChangeStatus } from '@finny/shared';

import { usePartnerCodeChangeCommands } from '../use-partner-code-change-commands';
import { useRequestCompanyName } from '../use-request-company-name';
import { PartnerCodeChangeDecisionCard } from './partner-code-change-decision-card';
import { PartnerCodeChangeHeader } from './partner-code-change-header';
import { PartnerCodeChangeNotices } from './partner-code-change-notices';
import { PartnerCodeChangeRequestCard } from './partner-code-change-request-card';
import { PartnerCodeChangeStepsCard } from './partner-code-change-steps-card';
import { PartnerCodeChangeWithdrawDialog } from './partner-code-change-withdraw-dialog';

import type { IPartnerCodeChange } from '@finny/shared';

interface IPartnerCodeChangeViewProps {
  /**
   * The request. The page gives each request a view of its own (`key`): what the viewer did to
   * one request says nothing about the next.
   */
  change: IPartnerCodeChange;
  /** When it was read; `null` when the last try to read it failed, and it may be out of date. */
  readAt: number | null;
}

/**
 * A request to change a partner's code (design 4.10, Figma 383:23986): what was asked, the
 * steps of its approval, and what the viewer may do to it. The server says who may withdraw it
 * and whose turn it is (`viewer`); while the company of the request is inactive nobody acts on
 * it (UC 4.10 4f).
 */
export const PartnerCodeChangeView = ({ change, readAt }: IPartnerCodeChangeViewProps) => {
  const { withdrawal, decision, error, failedApproval, approved } = usePartnerCodeChangeCommands(
    change.id,
    readAt,
  );
  const companyName = useRequestCompanyName(change.company);
  const isFrozen = change.status === EPartnerCodeChangeStatus.Pending && !change.company.isActive;
  const canWithdraw = change.viewer.canWithdraw && !isFrozen;
  const decidableStep = isFrozen
    ? undefined
    : change.steps.find(({ role }) => role === change.viewer.decidableRole);

  return (
    <>
      <PartnerCodeChangeHeader
        change={change}
        onWithdraw={canWithdraw ? withdrawal.open : undefined}
      />
      <PartnerCodeChangeNotices
        approved={approved}
        change={change}
        companyName={companyName}
        error={error}
        failedApproval={failedApproval}
        isFrozen={isFrozen}
      />
      <PartnerCodeChangeRequestCard change={change} />
      <PartnerCodeChangeStepsCard steps={change.steps} />
      {decidableStep ? (
        <PartnerCodeChangeDecisionCard
          isApproving={decision.isApproving}
          isRejecting={decision.isRejecting}
          onApprove={decision.approve}
          onReasonMissing={decision.clearError}
          onReject={decision.reject}
          step={decidableStep}
        />
      ) : null}
      {withdrawal.isOpen ? (
        <PartnerCodeChangeWithdrawDialog
          companyName={companyName}
          error={withdrawal.error}
          isPending={withdrawal.isPending}
          newCode={change.newCode}
          oldCode={change.oldCode}
          onConfirm={withdrawal.confirm}
          onDismiss={withdrawal.dismiss}
        />
      ) : null}
    </>
  );
};
