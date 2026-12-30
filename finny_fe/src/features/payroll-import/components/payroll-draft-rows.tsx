import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import styles from './payroll-draft-rows.module.css';
import { PayrollSectionCard } from './payroll-section-card';

import type { ReactNode, Ref } from 'react';

/** A draft of the import, and what is to be put right in it before it is posted. */
export interface IPayrollDraftRow {
  key: string;
  /** The draft, for the way to it. */
  entryId: string | null;
  /** Empty for who may not see what each person is paid (UC 4.16, 1a). */
  employeeCode: string;
  /** Its row of the file; `null` for an import made before v0.4.0, which did not keep it. */
  lineNo: number | null;
  text: string;
  /** What can be done about it here, under the sentence. */
  action?: ReactNode;
}

interface IPayrollDraftRowsProps {
  ref?: Ref<HTMLDivElement>;
  title: string;
  /** "1 lỗi", "2 dòng". */
  note: string;
  /** Header of the sentences. */
  textLabel: string;
  rows: IPayrollDraftRow[];
}

/**
 * The card of the drafts that cannot be posted as they are ("Lỗi khi ghi sổ" of design 4.16, Figma
 * 1680:308792): the draft, its row of the file, what is wrong. The draft opens on its own page.
 */
export const PayrollDraftRows = ({ ref, title, note, textLabel, rows }: IPayrollDraftRowsProps) => {
  const { t } = useTranslation(['payrollImport', 'common']);
  const nameOf = ({ employeeCode }: IPayrollDraftRow): string =>
    employeeCode
      ? t('payrollImport:detail.issues.draftOf', { code: employeeCode })
      : t('payrollImport:detail.issues.draft');

  return (
    <PayrollSectionCard ref={ref} note={note} title={title}>
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.entry}>
              {t('payrollImport:detail.issues.column.entry')}
            </GridHeaderCell>
            <GridHeaderCell className={cn(styles.line, styles.fromTablet)}>
              {t('payrollImport:detail.issues.column.line')}
            </GridHeaderCell>
            <GridHeaderCell>{textLabel}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {rows.map((row) => (
            <GridRow key={row.key}>
              <GridCell type="link">
                {row.entryId === null ? (
                  nameOf(row)
                ) : (
                  <Link to={journalEntryPath(row.entryId)}>{nameOf(row)}</Link>
                )}
              </GridCell>
              <GridCell className={styles.fromTablet}>{row.lineNo ?? t('common:unnamed')}</GridCell>
              <GridCell>
                {row.text}
                {row.action ? <div className={styles.action}>{row.action}</div> : null}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </PayrollSectionCard>
  );
};
