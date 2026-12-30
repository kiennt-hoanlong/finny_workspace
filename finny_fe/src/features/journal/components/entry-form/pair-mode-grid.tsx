import { useState } from 'react';

import { sumDong } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { EntryMarksRow, useRowGaps } from '../entry-marks';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { DetailPanel } from './detail-panel';
import styles from './entry-lines.module.css';
import { EntryPairRow } from './entry-pair-row';
import { getPanelBoxes, getShownBoxes } from './line-usage';
import { showRowDetail } from './show-on-screen';
import { useRowOnEnter } from './use-row-on-enter';

import type { TEntryPairsApi } from './use-entry-pairs';
import type { ILineCatalogs } from './use-line-catalogs';
import type { TLinePartnersApi } from './use-line-partners';

/** Columns of the table, the one of the row actions included. */
const COLUMN_COUNT = 10;
/** Columns after the amount, which the two totals run across. */
const TOTALS_SPAN = COLUMN_COUNT - 4;

const HEADERS = [
  ['debitAccount', 'pairs'],
  ['creditAccount', 'pairs'],
  ['amount', 'pairs'],
  ['lineDescription', 'lines'],
  ['employee', 'lines'],
  ['fundSource', 'lines'],
  ['dueDate', 'lines'],
  ['contraAccount', 'lines'],
] as const;

interface IPairModeGridProps {
  pairs: TEntryPairsApi;
  partners: TLinePartnersApi;
  catalogs: ILineCatalogs;
  invalidRows: number[];
}

/** The table of "Cặp Nợ Có" (Figma 739:93758), each row opening the details of its two sides. */
export const PairModeGrid = ({ pairs, partners, catalogs, invalidRows }: IPairModeGridProps) => {
  const { t } = useTranslation('journal');
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const gapsOf = useRowGaps();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rowOnEnter = useRowOnEnter(pairs.values.length, pairs.addOnEnter);
  const total = sumDong(pairs.values.map((pair) => pair.amount ?? 0));
  const totalText = formatVnNumber(total, 0);

  return (
    <DataGrid aria-label={t('entryForm.lines.title')}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('entryForm.lines.line')}</GridHeaderCell>
          {HEADERS.map(([column, group]) => (
            <GridHeaderCell key={column} type={column === 'amount' ? 'number' : 'text'}>
              {t(`entryForm.${group}.${column}`)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell aria-label={t('entryForm.lines.actions')} />
        </GridRow>
      </GridHead>
      <GridBody {...rowOnEnter}>
        {pairs.values.flatMap((pair, index) => {
          const key = pairs.keys[index] ?? String(index);
          const isDetailOpen = openKey === key;
          const accounts = {
            debit: findAccount(pair.debitAccount?.id ?? null),
            credit: findAccount(pair.creditAccount?.id ?? null),
          };
          const usages = {
            debit: getShownBoxes(pair.debitAccount, accounts.debit, pair.debit.saved),
            credit: getShownBoxes(pair.creditAccount, accounts.credit, pair.credit.saved),
          };
          const row = (
            <EntryPairRow
              key={key}
              catalogs={catalogs}
              creditUsage={usages.credit}
              debitUsage={usages.debit}
              index={index}
              isDetailOpen={isDetailOpen}
              isInvalid={invalidRows.includes(index)}
              onToggleDetail={() => setOpenKey(isDetailOpen ? null : key)}
              pair={pair}
              pairs={pairs}
              onAccountChange={(side, account) => {
                pairs.changeAccount(index, side, account);
                partners.followAccount(pair[side].partner, account);
              }}
            />
          );
          const marks = (
            <EntryMarksRow
              key={`${key}-marks`}
              gaps={gapsOf(pair.debitLineId, pair.creditLineId)}
              span={COLUMN_COUNT}
            />
          );
          if (!isDetailOpen) return [row, marks];
          return [
            row,
            marks,
            <GridRow key={`${key}-detail`}>
              <GridCell colSpan={COLUMN_COUNT}>
                <div ref={showRowDetail} className={styles.sides}>
                  {(['debit', 'credit'] as const).map((side) => (
                    <DetailPanel
                      key={side}
                      account={accounts[side]}
                      boxes={getPanelBoxes(side, usages.debit, usages.credit)}
                      catalogs={catalogs}
                      onChange={(patch) => pairs.changeSide(index, side, patch)}
                      title={t(`entryForm.pairs.${side}Detail`)}
                      usage={usages[side]}
                      values={pair[side]}
                      partnerBox={partners.getBox(accounts[side], (partner) =>
                        pairs.changePartner(index, side, partner),
                      )}
                    />
                  ))}
                </div>
              </GridCell>
            </GridRow>,
          ];
        })}
      </GridBody>
      <GridFoot>
        <GridRow>
          <GridCell />
          <GridCell>{t('entryForm.lines.total')}</GridCell>
          <GridCell />
          <GridCell type="total">{totalText}</GridCell>
          <GridCell colSpan={TOTALS_SPAN}>
            {t('entryForm.pairs.totals', { debit: totalText, credit: totalText })}
          </GridCell>
        </GridRow>
      </GridFoot>
    </DataGrid>
  );
};
