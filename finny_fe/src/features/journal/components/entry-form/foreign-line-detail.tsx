import { useId } from 'react';

import { JOURNAL_LINE_DESCRIPTION_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, GridCell, GridRow, Input } from '@mindra-ui';

import { DetailPanel } from './detail-panel';
import styles from './entry-lines.module.css';
import { getLineUsage } from './line-usage';
import { showRowDetail } from './show-on-screen';

import type { IAccountView } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { TEntryLinesApi } from './use-entry-lines';
import type { ILineCatalogs } from './use-line-catalogs';

/** What the account of a row asks that the row has no column for (D10). */
const DETAIL_BOXES = ['partner', 'department', 'expenseItem'] as const;

interface IForeignLineDetailProps {
  index: number;
  line: TEntryLineFormValues;
  account: IAccountView | undefined;
  catalogs: ILineCatalogs;
  lines: TEntryLinesApi;
  /** Columns of the table. */
  span: number;
}

/** "Chi tiết dòng" opened under a row of the table of an entry in a foreign currency. */
export const ForeignLineDetail = ({
  index,
  line,
  account,
  catalogs,
  lines,
  span,
}: IForeignLineDetailProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const usage = getLineUsage(account);
  return (
    <GridRow>
      <GridCell colSpan={span}>
        <div ref={showRowDetail} className={styles.sides}>
          <DetailPanel
            account={account}
            boxes={DETAIL_BOXES.filter((box) => usage[box])}
            catalogs={catalogs}
            onChange={(patch) => lines.change(index, patch)}
            onPartnerChange={(partner) => lines.changePartner(index, partner)}
            title={t('entryForm.foreign.detailTitle', { lineNo: index + 1 })}
            values={line}
          />
          <Field>
            <FieldLabel htmlFor={id}>{t('entryForm.lines.lineDescription')}</FieldLabel>
            <Input
              id={id}
              maxLength={JOURNAL_LINE_DESCRIPTION_MAX_LENGTH}
              onChange={(event) => lines.change(index, { description: event.target.value })}
              value={line.description}
            />
          </Field>
        </div>
      </GridCell>
    </GridRow>
  );
};
