import {
  EEntryAmountMethod,
  SAMPLE_ENTRY_MAX_LINES,
  SAMPLE_ENTRY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { useFieldArray } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  Button,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  IconButton,
  Input,
  Select,
  SelectOption,
  TrashIcon,
} from '@mindra-ui';

import { composeNextLineNo } from '../sample-entry-view';
import { SampleEntryAccountCell } from './sample-entry-account-cell';
import styles from './sample-entry.module.css';

import type { ISampleEntryRef } from '@finny/shared';

import type { TSampleEntryForm } from '../use-sample-entry-form';

interface ISampleEntryLinesEditorProps {
  form: TSampleEntryForm;
  accounts: ISampleEntryRef[];
  /** 4b, 4c, 4e: said under the table (Figma a1). */
  errorText: string | undefined;
}

const AMOUNT_METHODS = Object.values(EEntryAmountMethod);

/**
 * "Dòng định khoản" (Bảng 4.11b): STT, TK Nợ, TK Có, Cách tính số tiền, Diễn giải dòng. "Thêm dòng"
 * numbers the line after the largest (bước 3); the user may change a number (4e).
 */
export const SampleEntryLinesEditor = ({
  form,
  accounts,
  errorText,
}: ISampleEntryLinesEditorProps) => {
  const { t } = useTranslation('sampleEntry');
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'lines' });

  const handleAdd = (): void => {
    const lineNos = form.getValues('lines').map(({ lineNo }) => lineNo);
    append({
      lineNo: composeNextLineNo(lineNos),
      debitAccountId: '',
      creditAccountId: '',
      amountMethod: '',
      description: '',
    });
  };

  return (
    <section aria-label={t('field.lines')} className={styles.lines}>
      <h3 className={cn(styles.linesTitle, 'mindra-text-sm-semibold')}>{t('field.lines')}</h3>
      {fields.length > 0 ? (
        <div className={styles.linesScroll}>
          <DataGrid>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('line.lineNo')}</GridHeaderCell>
                <GridHeaderCell>{t('line.debit')}</GridHeaderCell>
                <GridHeaderCell>{t('line.credit')}</GridHeaderCell>
                <GridHeaderCell>{t('line.amountMethod')}</GridHeaderCell>
                <GridHeaderCell>{t('line.description')}</GridHeaderCell>
                <GridHeaderCell aria-label={t('column.actions')} />
              </GridRow>
            </GridHead>
            <GridBody>
              {fields.map((field, index) => {
                const lineNo = form.getValues(`lines.${index}.lineNo`);
                return (
                  <GridRow key={field.id}>
                    <GridCell>
                      <Input
                        aria-label={t('line.lineNoOf', { lineNo })}
                        className={styles.lineNo}
                        min={1}
                        type="number"
                        {...form.register(`lines.${index}.lineNo`, { valueAsNumber: true })}
                      />
                    </GridCell>
                    <GridCell>
                      <SampleEntryAccountCell
                        accounts={accounts}
                        form={form}
                        index={index}
                        isInvalid={Boolean(errorText)}
                        label={t('line.debitOf', { lineNo })}
                        side="debitAccountId"
                      />
                    </GridCell>
                    <GridCell>
                      <SampleEntryAccountCell
                        accounts={accounts}
                        form={form}
                        index={index}
                        isInvalid={Boolean(errorText)}
                        label={t('line.creditOf', { lineNo })}
                        side="creditAccountId"
                      />
                    </GridCell>
                    <GridCell>
                      <Select
                        aria-label={t('line.amountMethodOf', { lineNo })}
                        {...form.register(`lines.${index}.amountMethod`)}
                      >
                        <SelectOption value="">{t('amountMethod.MANUAL')}</SelectOption>
                        {AMOUNT_METHODS.filter(
                          (method) => method !== EEntryAmountMethod.Manual,
                        ).map((method) => (
                          <SelectOption key={method} value={method}>
                            {t(`amountMethod.${method}`)}
                          </SelectOption>
                        ))}
                      </Select>
                    </GridCell>
                    <GridCell>
                      <Input
                        aria-label={t('line.descriptionOf', { lineNo })}
                        maxLength={SAMPLE_ENTRY_TEXT_MAX_LENGTH}
                        {...form.register(`lines.${index}.description`)}
                      />
                    </GridCell>
                    <GridCell>
                      <IconButton
                        aria-label={t('action.removeLine', { lineNo })}
                        onClick={() => remove(index)}
                        size="sm"
                        variant="ghost"
                      >
                        <TrashIcon />
                      </IconButton>
                    </GridCell>
                  </GridRow>
                );
              })}
            </GridBody>
          </DataGrid>
        </div>
      ) : null}
      {errorText ? (
        <p className={cn(styles.linesError, 'mindra-text-sm-regular')} role="alert">
          {errorText}
        </p>
      ) : null}
      <Button
        className={styles.addLine}
        disabled={fields.length >= SAMPLE_ENTRY_MAX_LINES}
        onClick={handleAdd}
        size="sm"
        type="button"
        variant="outline"
      >
        {t('action.addLine')}
      </Button>
    </section>
  );
};
