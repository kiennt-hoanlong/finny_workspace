import { useTranslation } from 'react-i18next';

import { GridCell, GridRow } from '@mindra-ui';

import { DetailPanel } from './detail-panel';
import styles from './entry-lines.module.css';
import { LineDescriptionField } from './line-description-field';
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
          <LineDescriptionField
            onChange={(description) => lines.change(index, { description })}
            value={line.description}
          />
        </div>
      </GridCell>
    </GridRow>
  );
};
