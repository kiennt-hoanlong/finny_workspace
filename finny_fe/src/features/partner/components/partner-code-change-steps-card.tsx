import { useTranslation } from 'react-i18next';

import { BREAKPOINT_QUERIES, useMediaQuery } from '@mindra-ui';

import { toCodeChangeStepRow } from '../code-change-format';
import { PartnerCodeChangeStepItems } from './partner-code-change-step-items';
import { PartnerCodeChangeStepTable } from './partner-code-change-step-table';
import styles from './partner-code-change-steps-card.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerCodeChangeStep } from '@finny/shared';

interface IPartnerCodeChangeStepsCardProps {
  /** Both steps, the chief accountant's first. */
  steps: IPartnerCodeChangeStep[];
}

/**
 * Card "Các bước duyệt" of design 4.10 (Figma 383:23986): a grid from a tablet up, items on a
 * phone.
 */
export const PartnerCodeChangeStepsCard = ({ steps }: IPartnerCodeChangeStepsCardProps) => {
  const { t } = useTranslation('partner');
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);
  const rows = steps.map((step) => toCodeChangeStepRow(step, t));

  return (
    <PartnerSectionCard note={t('codeChange.steps.note')} title={t('codeChange.steps.title')}>
      <div className={styles.flush}>
        {isTablet ? (
          <PartnerCodeChangeStepTable isWide={isDesktop} rows={rows} />
        ) : (
          <PartnerCodeChangeStepItems rows={rows} />
        )}
      </div>
    </PartnerSectionCard>
  );
};
