import styles from './partner-info-card.module.css';
import { PartnerRevealButton } from './partner-reveal-button';

import type { IPartnerNumberReveal } from '../use-partner-number-reveal';

interface IPartnerPersonNumberProps {
  /** The title of the field. */
  field: string;
  /** Masked, or in full while "Hiện" shows the numbers; an organization's is never masked. */
  number: string;
  reveal: IPartnerNumberReveal;
}

/** A number of "Thông tin chung", with "Hiện" under it for whoever may see it in full (QT-34 b). */
export const PartnerPersonNumber = ({ field, number, reveal }: IPartnerPersonNumberProps) => {
  if (!reveal.canReveal) return number;
  return (
    <span className={styles.number}>
      {number}
      <PartnerRevealButton field={field} reveal={reveal} />
    </span>
  );
};
