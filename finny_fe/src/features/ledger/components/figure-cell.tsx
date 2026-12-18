import { Link } from 'react-router';

import { TRACE_STATE } from '@/features/journal';
import { formatBookAmount } from '@/features/journal-book';
import { GridCell } from '@mindra-ui';

import styles from './balances.module.css';

interface IFigureCellProps {
  /** In dong, never negative. 0 leaves the cell empty, as the design draws it. */
  amount: number;
  /** The ledger whose lines add up to the figure; `null` for a figure that leads nowhere. */
  to: string | null;
}

/** One of the six figures of a row of a balance table: a link to its lines (UC 4.9 bước 1). */
export const FigureCell = ({ amount, to }: IFigureCellProps) => {
  const text = formatBookAmount(amount);
  if (text === '' || to === null) return <GridCell type="number">{text}</GridCell>;
  return (
    <GridCell className={styles.figure} type="number">
      <Link className={styles.figureLink} state={TRACE_STATE} to={to}>
        {text}
      </Link>
    </GridCell>
  );
};
