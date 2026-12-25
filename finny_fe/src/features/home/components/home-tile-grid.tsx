import { Link } from 'react-router';

import { Card, cn } from '@mindra-ui';

import styles from './home-tile-grid.module.css';

import type { IHomeTile } from '@/constants';

const HomeTile = ({ tile: { title, figure, description, to } }: { tile: IHomeTile }) => (
  <li className={styles.item}>
    <Card className={styles.tile}>
      <h2 className={cn(styles.title, 'mindra-text-sm-semibold')}>
        <Link className={styles.link} to={to}>
          {title}
        </Link>
      </h2>
      {figure === undefined ? null : (
        <p className={cn(styles.figure, 'mindra-text-sm-regular')}>{figure}</p>
      )}
      {description === undefined ? null : (
        <p className={cn(styles.description, 'mindra-text-sm-regular')}>{description}</p>
      )}
    </Card>
  </li>
);

/** The tiles of the home page (Figma 736:362217), in the order given. Nothing without a tile. */
export const HomeTileGrid = ({ tiles }: { tiles: readonly IHomeTile[] }) =>
  tiles.length === 0 ? null : (
    <ul className={styles.tiles}>
      {tiles.map((tile) => (
        <HomeTile key={tile.id} tile={tile} />
      ))}
    </ul>
  );
