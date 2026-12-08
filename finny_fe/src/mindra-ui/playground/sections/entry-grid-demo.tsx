import { useState } from 'react';

import {
  DataGrid,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridLookupEditCell,
  GridNumberEditCell,
  GridRow,
  GridTextEditCell,
  sumBy,
} from '../../components';
import { formatVnNumber } from '../../utils';
import { ACCOUNTS, LOOKUP_TEXT, PARTNERS, VOUCHER_LINES } from '../sample-data';
import styles from './sections.module.css';

import type { IVoucherLine } from '../sample-data';

/** Voucher lines (Figma "Phiếu chi PC00125", tab Hạch toán): every cell is editable. */
export const EntryGridDemo = () => {
  const [lines, setLines] = useState(VOUCHER_LINES);

  const update = <K extends keyof IVoucherLine>(id: string, key: K, value: IVoucherLine[K]) =>
    setLines((previous) =>
      previous.map((line) => (line.id === id ? { ...line, [key]: value } : line)),
    );

  return (
    <div className={styles.gridFrame}>
      <DataGrid aria-label="Hạch toán">
        <GridHead>
          <GridRow>
            <GridHeaderCell type="number">#</GridHeaderCell>
            <GridHeaderCell>Diễn giải</GridHeaderCell>
            <GridHeaderCell>TK Nợ</GridHeaderCell>
            <GridHeaderCell>TK Có</GridHeaderCell>
            <GridHeaderCell type="number">Số tiền</GridHeaderCell>
            <GridHeaderCell>Đối tượng</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {lines.map((line, index) => (
            <GridRow key={line.id}>
              <GridCell type="number">{index + 1}</GridCell>
              <GridTextEditCell
                label="Diễn giải"
                onCommit={(next) => update(line.id, 'description', next)}
                value={line.description}
              />
              <GridLookupEditCell
                label="TK Nợ"
                onCommit={(next) => update(line.id, 'debit', next)}
                options={ACCOUNTS}
                value={line.debit}
                {...LOOKUP_TEXT}
              />
              <GridLookupEditCell
                label="TK Có"
                onCommit={(next) => update(line.id, 'credit', next)}
                options={ACCOUNTS}
                value={line.credit}
                {...LOOKUP_TEXT}
              />
              <GridNumberEditCell
                label="Số tiền"
                onCommit={(next) => update(line.id, 'amount', next)}
                value={line.amount}
              />
              <GridLookupEditCell
                label="Đối tượng"
                onCommit={(next) => update(line.id, 'partner', next)}
                options={PARTNERS}
                value={line.partner}
                {...LOOKUP_TEXT}
              />
            </GridRow>
          ))}
        </GridBody>
        <GridFoot>
          <GridRow>
            <GridCell colSpan={4} type="total">
              Tổng cộng
            </GridCell>
            <GridCell type="total">
              {formatVnNumber(
                sumBy(lines, (line) => line.amount),
                0,
              )}
            </GridCell>
            <GridCell type="total" />
          </GridRow>
        </GridFoot>
      </DataGrid>
    </div>
  );
};
