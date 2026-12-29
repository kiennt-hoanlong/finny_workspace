import styles from './book-print-sheet.module.css';

export interface IPrintColumn {
  label: string;
  /**
   * `text`, and `short`, a name or the number of a paper, wrap where the column ends. `whole`, a day
   * or a number of Finny, and `figure`, an amount, never do.
   */
  type: 'text' | 'short' | 'whole' | 'figure';
}

export interface IPrintRow {
  id: string;
  /** One text for each column, in their order. */
  cells: readonly (string | null)[];
}

interface IBookPrintTableProps {
  columns: readonly IPrintColumn[];
  rows: readonly IPrintRow[];
}

/** The table of a print: its head comes back on every page, and a row is never cut in two. */
export const BookPrintTable = ({ columns, rows }: IBookPrintTableProps) => (
  <table className={styles.table}>
    <thead>
      <tr>
        {columns.map(({ label, type }) => (
          <th key={label} className={styles[type]} scope="col">
            {label}
          </th>
        ))}
      </tr>
    </thead>
    <tbody>
      {rows.map(({ id, cells }) => (
        <tr key={id}>
          {columns.map(({ label, type }, at) => (
            <td key={label} className={styles[type]}>
              {cells[at]}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  </table>
);
