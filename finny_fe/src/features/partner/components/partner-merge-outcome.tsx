import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { focusOnMount } from '@/lib';
import { Callout, formatVnNumber } from '@mindra-ui';

import { getPartnerPath } from '../config';
import { formatCompanyNames } from '../format';
import styles from './partner-merge-outcome.module.css';

import type { ICodedRef, IPartnerMergeSuggestion } from '@finny/shared';

interface IPartnerMergeOutcomeProps {
  suggestion: Pick<IPartnerMergeSuggestion, 'status' | 'decision'>;
  /**
   * Our companies whose MISA still lists the two partners, from the answer to the merge this
   * page sent: the reminder shows once, to the accountant who merged (QT-13.7 c).
   */
  misaCompanies?: ICodedRef[];
  /**
   * A command of this page just decided the suggestion: the frame that says how takes the focus,
   * the button clicked being gone. A frame read afterwards does not.
   */
  isDecidedHere?: boolean;
}

/**
 * What became of a suggestion once decided (plan §1.5; design 4.9 draws none): merged, with the
 * way to the partner kept; rejected by an accountant, with the reason; or closed by the system
 * because one of the two was merged elsewhere (QT-13.6 b), with the way to where it went. Draws
 * nothing while the suggestion waits, nor when the API leaves out what a frame needs.
 */
export const PartnerMergeOutcome = ({
  suggestion: { status, decision },
  misaCompanies = [],
  isDecidedHere = false,
}: IPartnerMergeOutcomeProps) => {
  const { t } = useTranslation('partner');
  // Given only once the command has ended: React hands it the frame then, whether the frame showed
  // a moment before or shows with it, and the frame takes the focus.
  const focusRef = isDecidedHere ? focusOnMount : undefined;

  const renderLink = ({ id, code, name }: ICodedRef) => (
    <Link className={styles.link} to={getPartnerPath(id)}>
      {t('detail.mergedLink', { code, name })}
    </Link>
  );

  if (decision === null || status === EPartnerMergeSuggestionStatus.Pending) return null;
  if (status === EPartnerMergeSuggestionStatus.Merged) {
    const { kept, merged, movedVoucherCount } = decision;
    // "chuyển 0 chứng từ" for a count the API left out could be wrong: no frame instead.
    if (kept === null || merged === null || movedVoucherCount === null) return null;
    const title = t('merge.outcome.merged', {
      merged: merged.code,
      kept: kept.code,
      count: movedVoucherCount,
      total: formatVnNumber(movedVoucherCount, 0),
    });
    return (
      <Callout ref={focusRef} tabIndex={-1} title={title} tone="success">
        {misaCompanies.length > 0 ? (
          <span className={styles.line}>
            {t('merge.outcome.misaReminder', {
              companies: formatCompanyNames(misaCompanies),
              merged: merged.code,
              kept: kept.code,
            })}
          </span>
        ) : null}
        {renderLink(kept)}
      </Callout>
    );
  }
  if (decision.decidedBy !== null) {
    // A frame titled "Lý do từ chối" over no reason says nothing: none instead.
    if (decision.rejectReason === null) return null;
    return (
      <Callout ref={focusRef} tabIndex={-1} title={t('merge.outcome.rejectReason')} tone="info">
        <span className={styles.line}>{decision.rejectReason}</span>
      </Callout>
    );
  }
  // Never the result of the viewer's own command: it takes no focus.
  if (decision.mergedElsewhereInto === null) return null;
  return (
    <Callout title={t('merge.outcome.rejectReason')} tone="info">
      <span className={styles.line}>
        {t('merge.outcome.mergedElsewhere', { code: decision.mergedElsewhereInto.code })}
      </span>
      {renderLink(decision.mergedElsewhereInto)}
    </Callout>
  );
};
