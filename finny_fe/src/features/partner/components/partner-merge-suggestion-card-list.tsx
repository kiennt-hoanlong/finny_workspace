import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatVnDate } from '@/lib';
import { cn } from '@mindra-ui';

import { getPartnerMergeSuggestionPath } from '../config';
import { formatPartnerLabel, formatPartnerMergeSignals } from '../format';
import styles from './partner-merge-suggestion-card-list.module.css';
import { PartnerMergeSuggestionStatusBadge } from './partner-merge-suggestion-status-badge';

import type { IPartnerMergeSuggestionSummary } from '@finny/shared';

interface IPartnerMergeSuggestionCardListProps {
  suggestions: IPartnerMergeSuggestionSummary[];
  className?: string;
}

/**
 * One suggestion on a phone: the two partners, then the basis and the day it was made. The
 * origin and who made it wait for a wider screen.
 */
const PartnerMergeSuggestionCard = ({
  suggestion,
}: {
  suggestion: IPartnerMergeSuggestionSummary;
}) => {
  const { t } = useTranslation('partner');
  const summary = [
    formatPartnerMergeSignals(suggestion, t),
    formatVnDate(new Date(suggestion.createdAt)),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className={styles.item}>
      <div className={styles.text}>
        <Link
          className={cn(styles.title, 'mindra-text-sm-medium')}
          to={getPartnerMergeSuggestionPath(suggestion.id)}
        >
          {formatPartnerLabel(suggestion.first)}
        </Link>
        <p className={cn(styles.line, 'mindra-text-sm-regular')}>
          {formatPartnerLabel(suggestion.second)}
        </p>
        <p className={cn(styles.line, styles.summary, 'mindra-text-xs-regular')}>{summary}</p>
      </div>
      <PartnerMergeSuggestionStatusBadge status={suggestion.status} />
    </li>
  );
};

/**
 * Rows of design 4.9, step 1 on a phone, after the partner list (plan §1.5): one item per
 * suggestion instead of a grid row.
 */
export const PartnerMergeSuggestionCardList = ({
  suggestions,
  className,
}: IPartnerMergeSuggestionCardListProps) => (
  <ul className={cn(styles.list, className)}>
    {suggestions.map((suggestion) => (
      <PartnerMergeSuggestionCard key={suggestion.id} suggestion={suggestion} />
    ))}
  </ul>
);
