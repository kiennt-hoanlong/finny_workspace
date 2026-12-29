import { EMisaEntryLabel, EMisaEntryState } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import type { IMisaEntryStanding } from '@finny/shared';
import type { ComponentProps } from 'react';

type TBadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>;

/** Figma 1680:304636 draws "Chưa chốt" grey and "Đã chốt" green. */
const STATE_VARIANTS: Record<EMisaEntryState, TBadgeVariant> = {
  [EMisaEntryState.Open]: 'secondary',
  [EMisaEntryState.Closed]: 'success',
};

/** Orange is what still waits for the accountant; the two others only tell what was done. */
const LABEL_VARIANTS: Record<EMisaEntryLabel, TBadgeVariant> = {
  [EMisaEntryLabel.Edited]: 'outline',
  [EMisaEntryLabel.LeftOpen]: 'outline',
  [EMisaEntryLabel.OriginalChanged]: 'warning',
  [EMisaEntryLabel.NeedsReexport]: 'warning',
};

/** Whether an entry of the MISA version is ready to be exported. */
export const MisaStateBadge = ({ state }: Pick<IMisaEntryStanding, 'state'>) => {
  const { t } = useTranslation('journalBook');
  return <Badge variant={STATE_VARIANTS[state]}>{t(`standing.stateValue.${state}`)}</Badge>;
};

/** What an entry of the MISA version is marked with, a badge each, in the order of the server. */
export const MisaLabelBadges = ({ labels }: Pick<IMisaEntryStanding, 'labels'>) => {
  const { t } = useTranslation('journalBook');
  return labels.map((label) => (
    <Badge key={label} variant={LABEL_VARIANTS[label]}>
      {t(`standing.labelValue.${label}`)}
    </Badge>
  ));
};
