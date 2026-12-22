import { useId } from 'react';

import { useFieldArray, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  cn,
  DataGrid,
  GridBody,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { getNextDocumentOrder } from '../expense-item-view';
import { DOCUMENT_NAME_TAKEN_KEY } from '../schemas';
import { makeEmptyDocument } from '../use-expense-item-form';
import { ExpenseItemDocumentRow } from './expense-item-document-row';
import styles from './expense-item.module.css';

import type { ISaveExpenseItemInput } from '@finny/shared';
import type { UseFormReturn } from 'react-hook-form';

import type { IExpenseItemFormValues } from '../schemas';

interface IExpenseItemDocumentRowsProps {
  form: UseFormReturn<IExpenseItemFormValues, unknown, ISaveExpenseItemInput>;
}

/**
 * "Hồ sơ của hạng mục" (Bảng 4.8b, Figma 743:106470): a table with one row per document. "Xóa
 * dòng" only takes the row off the form, without a question: nothing is lost before "Lưu"
 * (bước 4, QT-93 d).
 */
export const ExpenseItemDocumentRows = ({ form }: IExpenseItemDocumentRowsProps) => {
  const { t } = useTranslation('expenseItem');
  const titleId = useId();
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'documents' });
  const documents = useWatch({ control: form.control, name: 'documents' });

  const documentErrors = form.formState.errors.documents;
  const hasTakenName = fields.some(
    (_, index) => documentErrors?.[index]?.name?.message === DOCUMENT_NAME_TAKEN_KEY,
  );

  return (
    <section className={styles.documents}>
      <h3 className={cn(styles.documentsTitle, 'mindra-text-sm-medium')} id={titleId}>
        {t('field.documents')}
      </h3>
      <DataGrid aria-labelledby={titleId} className={styles.documentsTable}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={cn(styles.documentName, styles.required)}>
              {t('field.documentName')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.required}>
              {t('field.documentRequired')}
            </GridHeaderCell>
            <GridHeaderCell>{t('field.requiredAt')}</GridHeaderCell>
            <GridHeaderCell className={styles.required} type="number">
              {t('field.sortOrder')}
            </GridHeaderCell>
            <GridHeaderCell>
              <span className={styles.srOnly}>{t('column.actions')}</span>
            </GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {fields.map((field, index) => (
            <ExpenseItemDocumentRow
              key={field.id}
              form={form}
              index={index}
              onRemove={() => remove(index)}
            />
          ))}
        </GridBody>
      </DataGrid>
      {hasTakenName ? <Callout title={t(DOCUMENT_NAME_TAKEN_KEY)} tone="destructive" /> : null}
      <div>
        <Button
          onClick={() => append(makeEmptyDocument(getNextDocumentOrder(documents)))}
          size="sm"
          type="button"
          variant="outline"
        >
          {t('action.addDocument')}
        </Button>
      </div>
    </section>
  );
};
