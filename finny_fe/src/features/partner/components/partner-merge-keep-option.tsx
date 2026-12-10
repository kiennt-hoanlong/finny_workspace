import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Badge, cn } from '@mindra-ui';

import { formatPartnerLabel } from '../format';
import styles from './partner-merge-keep-option.module.css';

import type { ICodedRef } from '@finny/shared';

interface IPartnerMergeKeepOptionProps {
  /** Shared by the options of the two cards, so the arrow keys move from one to the other. */
  name: string;
  partner: ICodedRef;
  isKept: boolean;
  /** The partner the system chose to keep: the kept option says why it was chosen. */
  isSuggested: boolean;
  /**
   * A user who cannot decide sees the choice as it stands and cannot change it; nor can anyone
   * while a command is on its way.
   */
  isDisabled: boolean;
  onKeep: (partnerId: string) => void;
}

/**
 * Top of a partner card of design 4.9: which of the two partners the merge keeps. The kept one
 * is outlined and badged "Đang chọn"; the other offers itself in its place.
 */
export const PartnerMergeKeepOption = ({
  name,
  partner,
  isKept,
  isSuggested,
  isDisabled,
  onKeep,
}: IPartnerMergeKeepOptionProps) => {
  const { t } = useTranslation('partner');
  const titleId = useId();
  const partnerLabelId = useId();
  const hintId = useId();
  const title = isKept ? t('merge.compare.kept') : t('merge.compare.chooseKeep');
  const hasHint = isKept && isSuggested;

  return (
    <label className={cn(styles.option, isKept && styles.kept, isDisabled && styles.disabled)}>
      {/* Named after the partner too: a screen reader listing the controls of the page shows
          the two options apart, as the titles of their cards do on screen. */}
      <input
        aria-describedby={hasHint ? hintId : undefined}
        aria-labelledby={`${titleId} ${partnerLabelId}`}
        checked={isKept}
        className={styles.radio}
        disabled={isDisabled}
        name={name}
        onChange={() => onKeep(partner.id)}
        type="radio"
        value={partner.id}
      />
      <span className={styles.text}>
        <span className="mindra-text-sm-medium" id={titleId}>
          {title}
        </span>
        {hasHint ? (
          <span className={cn(styles.hint, 'mindra-text-xs-regular')} id={hintId}>
            {t('merge.compare.suggestedKeep')}
          </span>
        ) : null}
      </span>
      <span hidden id={partnerLabelId}>
        {formatPartnerLabel(partner)}
      </span>
      {/* The checked radio already says so to a screen reader. */}
      {isKept ? (
        <Badge aria-hidden="true" className={styles.badge}>
          {t('merge.selected')}
        </Badge>
      ) : null}
    </label>
  );
};
