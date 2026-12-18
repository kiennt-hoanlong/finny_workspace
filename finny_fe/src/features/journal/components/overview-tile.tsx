import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Card, ChevronRightIcon, cn } from '@mindra-ui';

import styles from './accounting-overview.module.css';

import type { ReactNode } from 'react';

import type { TIconProps } from '@mindra-ui';

export interface IOverviewTile {
  id: string;
  icon: (props: TIconProps) => ReactNode;
  title: string;
  /** A label beside the title when the figure needs someone's attention. */
  badge?: ReactNode;
  description: string;
  figure: string;
  to: string;
}

/** One tile of the "Kế toán" page (Figma "Nav row"): what the screen is, its figure, the way in. */
export const OverviewTile = ({ tile }: { tile: IOverviewTile }) => {
  const { t } = useTranslation('journal');
  const TileIcon = tile.icon;

  return (
    <li className={styles.item}>
      <Card className={styles.tile}>
        <div className={styles.tileTop}>
          <span className={styles.tileIcon}>
            <TileIcon aria-hidden="true" />
          </span>
          <h2 className={cn(styles.tileTitle, 'mindra-text-base-semibold')}>{tile.title}</h2>
          {tile.badge}
        </div>
        <p className={cn(styles.tileText, 'mindra-text-sm-regular')}>{tile.description}</p>
        <div className={cn(styles.tileFooter, 'mindra-text-sm-medium')}>
          <span className={styles.figure}>{tile.figure}</span>
          <Link
            aria-label={t('overview.openTile', { title: tile.title })}
            className={styles.open}
            to={tile.to}
          >
            {t('overview.open')}
            <ChevronRightIcon aria-hidden="true" />
          </Link>
        </div>
      </Card>
    </li>
  );
};
