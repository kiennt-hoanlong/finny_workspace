import { useId, useState } from 'react';

import {
  EAuditModule,
  EPartnerIdentityField,
  EPartnerKind,
  EPartnerMergeSuggestionStatus,
  EPermissionAction,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ForbiddenState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import {
  PARTNER_MERGE_SUGGESTIONS_PATH,
  PartnerBreadcrumb,
  PartnerMergeConfirmCard,
  PartnerMergeErrorCallout,
  PartnerMergeIdentityCallout,
  PartnerMergeImpactCard,
  PartnerMergeKeepOption,
  PartnerMergeOutcome,
  PartnerMergeRejectDialog,
  PartnerMergeSideCard,
  PartnerMergeSuggestionHeader,
  usePartnerMergeDecision,
  usePartnerMergeLandingNotice,
} from '@/features/partner';
import { Callout } from '@mindra-ui';

import { PartnerMergeSuggestionLoader } from './partner-merge-suggestion-loader';
import styles from './partner-merge-suggestion-page.module.css';
import pageStyles from './partner-page.module.css';

import type { IPartnerMergeSide, IPartnerMergeSuggestion } from '@finny/shared';

interface IPartnerMergeSuggestionViewProps {
  suggestion: IPartnerMergeSuggestion;
}

/**
 * One suggestion, read only until an accountant decides (P0-T10.4), which happens here too
 * (P0-T10.5, P0-T10.6). Mounted again for each suggestion, so a partner chosen to keep on one,
 * and how a command on it ended, are not carried over to the next.
 */
const PartnerMergeSuggestionView = ({ suggestion }: IPartnerMergeSuggestionViewProps) => {
  const { t } = useTranslation('partner');
  const workingCompanyName = useSessionQuery().data?.activeCompany?.name ?? null;
  // Only what the user picked: the partner the system chose stays with the suggestion.
  const [chosenKeepId, setChosenKeepId] = useState<string | null>(null);
  const radioName = useId();
  const {
    first,
    second,
    status,
    viewer,
    suggestedKeepId,
    identityMismatches,
    isBlockedByInternalCompany,
  } = suggestion;
  // Someone who cannot decide sees the system's choice (design 4.9, S3), even when a reload has
  // just taken that right from a user who had picked the other partner.
  const keepId = viewer.canDecide ? (chosenKeepId ?? suggestedKeepId) : suggestedKeepId;
  const isPending = status === EPartnerMergeSuggestionStatus.Pending;
  const kept = first.partner.id === keepId ? first : second;
  const mergedAway = kept === first ? second : first;
  // An organization has no ID number: the row shows on both cards once either partner is a
  // person, so that the two list the same rows side by side.
  const showsIdentityNo =
    first.partner.kind === EPartnerKind.Individual ||
    second.partner.kind === EPartnerKind.Individual;
  // Once decided, the outcome says what happened: the choice, the impact and the warnings go.
  const isBlocked = isPending && isBlockedByInternalCompany;
  const showsWaiting = isPending && !viewer.canDecide;
  const showsImpact = isPending && !isBlockedByInternalCompany;
  // 2c already rules the merge out (design 4.9, S6): no need to warn of the identities too
  // (open question 7). The card still asks for the note whenever they differ, so a refusal that
  // asks for it (3b) finds its box.
  const showsIdentityMismatch = showsImpact && identityMismatches.length > 0;
  const decide = usePartnerMergeDecision({ suggestion, keepPartnerId: keepId });
  // "Tạo đề xuất" found the pair already waiting (1d): this is that suggestion, not a new one.
  const isLandingOnExisting = usePartnerMergeLandingNotice();
  const showsExisting = isPending && isLandingOnExisting;

  const renderSide = (side: IPartnerMergeSide) => {
    // Only the partner merged away is marked, and only while the merge can still happen.
    const isMergedAway = isPending && side === mergedAway;
    const isTaxCodeMismatch =
      isMergedAway && identityMismatches.includes(EPartnerIdentityField.TaxCode);
    const isIdentityNoMismatch =
      isMergedAway && identityMismatches.includes(EPartnerIdentityField.IdentityNo);
    const isInternalCompanyMismatch = isMergedAway && isBlockedByInternalCompany;
    // A command on its way holds the choice too: the merge sent names the partner it keeps.
    const keepOption = isPending ? (
      <PartnerMergeKeepOption
        isDisabled={!viewer.canDecide || decide.isDeciding}
        isKept={side === kept}
        isSuggested={side.partner.id === suggestedKeepId}
        name={radioName}
        onKeep={setChosenKeepId}
        partner={side.partner}
      />
    ) : null;

    return (
      <PartnerMergeSideCard
        isIdentityNoMismatch={isIdentityNoMismatch}
        isInternalCompanyMismatch={isInternalCompanyMismatch}
        isTaxCodeMismatch={isTaxCodeMismatch}
        keepOption={keepOption}
        showsIdentityNo={showsIdentityNo}
        side={side}
        workingCompanyName={workingCompanyName}
      />
    );
  };

  return (
    <article className={pageStyles.page}>
      <PartnerBreadcrumb
        parent={{ label: t('merge.listTitle'), to: PARTNER_MERGE_SUGGESTIONS_PATH }}
      />
      <PartnerMergeSuggestionHeader suggestion={suggestion} />
      {/* A command failed, and the suggestion read again has no card to say so in. */}
      {decide.pageError ? <PartnerMergeErrorCallout title={decide.pageError} /> : null}
      {showsExisting ? (
        <Callout
          title={viewer.canDecide ? t('merge.existing.canDecide') : t('merge.existing.waiting')}
          tone="info"
        />
      ) : null}
      <PartnerMergeOutcome
        isDecidedHere={decide.isDecidedHere}
        misaCompanies={decide.misaCompanies}
        suggestion={suggestion}
      />
      {isBlocked ? (
        <Callout title={t('merge.compare.blockedTitle')} tone="destructive">
          {t('merge.compare.blockedDescription')}
        </Callout>
      ) : null}
      {showsWaiting ? (
        <Callout title={t('merge.compare.waitingTitle')} tone="info">
          {t('merge.compare.waitingDescription')}
        </Callout>
      ) : null}
      <div className={styles.compare}>
        {renderSide(first)}
        {renderSide(second)}
      </div>
      {showsImpact ? (
        <PartnerMergeImpactCard
          canDecide={viewer.canDecide}
          impact={mergedAway.ifMerged}
          keptCode={kept.partner.code}
        />
      ) : null}
      {showsIdentityMismatch ? <PartnerMergeIdentityCallout fields={identityMismatches} /> : null}
      {decide.showCard ? (
        <PartnerMergeConfirmCard
          error={decide.cardError}
          isBlocked={isBlockedByInternalCompany}
          isConfirming={decide.isConfirming}
          isPending={decide.isDeciding}
          mergedCode={decide.mergedCode}
          needsVerification={identityMismatches.length > 0}
          onConfirm={decide.confirm}
          onReject={decide.openReject}
        />
      ) : null}
      {decide.isRejectOpen ? (
        <PartnerMergeRejectDialog
          error={decide.dialogError}
          isPending={decide.isRejecting}
          onDismiss={decide.dismissReject}
          onReject={decide.reject}
        />
      ) : null}
    </article>
  );
};

const renderView = (suggestion: IPartnerMergeSuggestion) => (
  <PartnerMergeSuggestionView key={suggestion.id} suggestion={suggestion} />
);

/**
 * FIN-03 design 4.9 Bước 2 to 7 (Figma 736:359845): the two partners of a merge suggestion side
 * by side, the partner to keep, what a merge would move, and the card to merge or reject them.
 * For whoever holds FIN-03 View, the cell of `GET /partner-merge-suggestions/:id`; who may merge
 * or reject is the server's call. The one title of the page names the tab in every state.
 */
export const PartnerMergeSuggestionPage = () => {
  const { t } = useTranslation('partner');

  return (
    <>
      <PageTitle title={t('merge.listTitle')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<ForbiddenState />}
        module={EAuditModule.Fin03}
      >
        <PartnerMergeSuggestionLoader>{renderView}</PartnerMergeSuggestionLoader>
      </PermissionGate>
    </>
  );
};
