import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './partner-section-card.module.css';

import type { ReactNode, Ref } from 'react';

interface IPartnerSectionCardProps {
  title: string;
  /** The title, for a card that gives it the focus once a row went with the button pressed. */
  titleRef?: Ref<HTMLHeadingElement>;
  /** Note at the right of the title, e.g. "Dấu * là trường bắt buộc". A phone leaves it out. */
  note?: string;
  /** Buttons after the note, e.g. "Thêm tài khoản" (design 4.5). A phone keeps them. */
  actions?: ReactNode;
  /** The content runs edge to edge under the header rule, as a grid does (design 4.5). */
  isFlush?: boolean;
  /**
   * The content is what an earlier page found, kept while the page asked for is read: it fades,
   * and takes neither clicks nor the focus, so nothing is done to a row about to leave.
   */
  isStale?: boolean;
  children: ReactNode;
}

/**
 * A card of the partner pages (designs 4.2 and 4.3): the title on a line of its own, set off
 * from the content by a rule. Each card is a region named by its title, so a screen reader can
 * jump between the cards of a page.
 */
export const PartnerSectionCard = ({
  title,
  titleRef,
  note,
  actions,
  isFlush = false,
  isStale = false,
  children,
}: IPartnerSectionCardProps) => {
  const titleId = useId();

  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.header}>
        <h2
          ref={titleRef}
          className={cn(styles.title, 'mindra-text-base-semibold')}
          id={titleId}
          tabIndex={titleRef ? -1 : undefined}
        >
          {title}
        </h2>
        {note ? <p className={cn(styles.note, 'mindra-text-xs-regular')}>{note}</p> : null}
        {actions ? <div className={styles.actions}>{actions}</div> : null}
      </div>
      <div
        className={cn(styles.body, isFlush && styles.flush, isStale && styles.stale)}
        inert={isStale}
      >
        {children}
      </div>
    </Card>
  );
};
