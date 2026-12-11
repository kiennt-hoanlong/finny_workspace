import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatPartnerSearchMatch } from '../format';
import styles from './partner-search-matches.module.css';

import type { IPartnerSearchMatch } from '@finny/shared';

interface IPartnerSearchMatchesProps {
  /** `searchMatches` of a row of the list: empty unless the search found it by such a field. */
  matches: IPartnerSearchMatch[];
}

/**
 * Why the search found a partner by something the list does not show (UC 4.1 bước 3, 3b, 3c):
 * one line per match, in the order the API sends them, e.g. "DT00131 đã gộp vào đối tác này".
 * How the lines look is a DRAFT: no design draws them yet.
 */
export const PartnerSearchMatches = ({ matches }: IPartnerSearchMatchesProps) => {
  const { t } = useTranslation('partner');

  return matches.map((match) => {
    const text = formatPartnerSearchMatch(match, t);
    // The API leaves out a match equal to another once masked, so no two share a key.
    return (
      <span
        key={`${match.field}:${match.value}:${match.bankName ?? ''}`}
        className={cn(styles.match, 'mindra-text-xs-regular')}
        title={text}
      >
        {text}
      </span>
    );
  });
};
