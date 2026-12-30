import { useState } from 'react';

import { EEntryImportAskCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  ChevronDownIcon,
  ChevronRightIcon,
  cn,
  formatVnNumber,
  GridCell,
  GridRow,
} from '@mindra-ui';

import { countChosenApart } from '../account-lines';
import { countOf } from '../format';
import { composeAskSentence } from '../sentences';
import { EntryAccountPicker } from './entry-account-picker';
import { EntryAccountRows } from './entry-account-rows';
import styles from './entry-check-accounts.module.css';

import type { ICodedRef } from '@finny/shared';

import type { IAccountLine } from '../account-lines';
import type { TEntryCheck } from '../use-entry-check';

interface IEntryAccountLineProps extends Pick<TEntryCheck, 'chooseAccount'> {
  line: IAccountLine;
  /** The drafts are being made of what is on screen. */
  isDisabled: boolean;
}

/** "Đã khớp", "Chưa có tài khoản Finny", or that one of the two sides is to be another account. */
const LineStatus = ({ ask, isAnswered }: Pick<IAccountLine, 'ask' | 'isAnswered'>) => {
  const { t } = useTranslation('entryImport');
  if (isAnswered) return <Badge variant="success">{t('accounts.matched')}</Badge>;
  const isSame = ask === EEntryImportAskCode.SameAccount;
  return <Badge variant="warning">{t(isSame ? 'accounts.same' : 'accounts.open')}</Badge>;
};

/** The boxes of a line: one for all its rows, or one a side for what is asked row by row. */
const LinePickers = ({ line, isDisabled, chooseAccount }: IEntryAccountLineProps) => {
  const { t } = useTranslation('entryImport');
  const { place, code, account, rows } = line;
  if (place) {
    const chooseForLine = (chosen: ICodedRef): void => {
      chooseAccount(place, chosen);
      // A row that has it already goes with the others from now on, as one given it by itself does.
      rows
        .filter((row) => row.account?.id === chosen.id)
        .forEach(({ rowNo, side }) => chooseAccount({ rowNo, side }, null));
    };
    return (
      <EntryAccountPicker
        account={account}
        isDisabled={isDisabled}
        label={t('accounts.ofLine', { code })}
        onChoose={chooseForLine}
      />
    );
  }
  return rows.map((row) => {
    const side = t(`accounts.side.${row.side}`);
    return (
      <div key={row.side} className={styles.side}>
        {rows.length > 1 ? (
          <span className="mindra-text-xs-regular">{t('accounts.sideLabel', { side })}</span>
        ) : null}
        <EntryAccountPicker
          account={row.account}
          isDisabled={isDisabled}
          label={t('accounts.ofRow', { rowNo: row.rowNo, side })}
          onChoose={(chosen) => chooseAccount({ rowNo: row.rowNo, side: row.side }, chosen)}
        />
      </div>
    );
  });
};

/**
 * A line of "Tài khoản trong tệp" (design 4.17 bước 3): the account as the file has it, the rows that
 * have it, the Finny account they go to and where that stands. What it waits for is said under its
 * name. One of several rows opens on them, to choose for each (1426-q2).
 */
export const EntryAccountLine = (props: IEntryAccountLineProps) => {
  const { t } = useTranslation('entryImport');
  const [isOpen, setIsOpen] = useState(false);
  const { line } = props;
  const { code, name, place, rows } = line;
  const rowCount = new Set(rows.map(({ rowNo }) => rowNo)).size;
  const apart = countChosenApart(line);
  const sentence = line.isAnswered ? null : composeAskSentence(line, t);
  const canOpen = place !== null && rows.length > 1;
  const Chevron = isOpen ? ChevronDownIcon : ChevronRightIcon;

  return (
    <>
      <GridRow>
        <GridCell>{code ?? t('accounts.emptyCode')}</GridCell>
        <GridCell>
          {name}
          {sentence ? (
            <p className={cn(styles.sentence, 'mindra-text-xs-regular')}>{sentence}</p>
          ) : null}
          {apart > 0 ? (
            <p className={cn(styles.sentence, 'mindra-text-xs-regular')}>
              {t('accounts.apart', countOf(apart))}
            </p>
          ) : null}
        </GridCell>
        <GridCell type="number">
          {canOpen ? (
            <Button
              aria-expanded={isOpen}
              aria-label={t('accounts.expand', { code })}
              className={styles.toggle}
              onClick={() => setIsOpen((before) => !before)}
              size="sm"
              variant="ghost"
            >
              <Chevron className={styles.chevron} />
              {formatVnNumber(rowCount, 0)}
            </Button>
          ) : (
            formatVnNumber(rowCount, 0)
          )}
        </GridCell>
        <GridCell>
          <LinePickers {...props} />
        </GridCell>
        <GridCell type="status">
          <LineStatus ask={line.ask} isAnswered={line.isAnswered} />
        </GridCell>
      </GridRow>
      {canOpen && isOpen ? <EntryAccountRows {...props} /> : null}
    </>
  );
};
