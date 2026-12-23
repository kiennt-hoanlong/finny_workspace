import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { SharedAccountLookup } from '@/features/account';
import { Input, Select, SelectOption } from '@mindra-ui';

import { composeEntryChoices, composeRefText } from '../cash-flow-mapping-view';
import { EXCLUDED_INDICATOR } from '../search-params';
import { CashFlowMappingField } from './cash-flow-mapping-field';
import { DirectionSelect, SampleEntrySelect } from './cash-flow-mapping-selects';
import styles from './cash-flow-mapping.module.css';

import type { ICashFlowMapping, ICashFlowMappingChoices } from '@finny/shared';

import type {
  TCashFlowMappingFieldErrors,
  TCashFlowMappingForm,
} from '../use-cash-flow-mapping-form';

interface ICashFlowMappingFormFieldsProps {
  form: TCashFlowMappingForm;
  row: ICashFlowMapping | null;
  choices: ICashFlowMappingChoices;
  propsOf: TCashFlowMappingFieldErrors['propsOf'];
}

/** What names a row (Bảng 4.19a dòng 1 đến 3), to choose from. */
const NameFields = ({ form, row, choices, propsOf }: ICashFlowMappingFormFieldsProps) => {
  const { t } = useTranslation('cashFlowMapping');
  const {
    field: { ref, value, onBlur, onChange },
  } = useController({ control: form.control, name: 'contraAccountId' });
  return (
    <>
      <CashFlowMappingField
        isRequired
        id="mapping-direction"
        label={t('field.direction')}
        {...propsOf('direction')}
      >
        <DirectionSelect
          aria-invalid={propsOf('direction').isInvalid}
          id="mapping-direction"
          {...form.register('direction')}
        />
      </CashFlowMappingField>
      <CashFlowMappingField
        isRequired
        hint={t('field.contraAccountHint')}
        id="mapping-account"
        label={t('field.contraAccount')}
        {...propsOf('contraAccountId')}
      >
        <SharedAccountLookup
          ref={ref}
          aria-invalid={propsOf('contraAccountId').isInvalid}
          id="mapping-account"
          keptId={row?.contraAccount.id}
          onBlur={onBlur}
          onChoose={onChange}
          value={value}
        />
      </CashFlowMappingField>
      <CashFlowMappingField
        id="mapping-entry"
        label={t('field.sampleEntry')}
        {...propsOf('sampleEntryId')}
      >
        <SampleEntrySelect
          aria-invalid={propsOf('sampleEntryId').isInvalid}
          entries={composeEntryChoices(choices.sampleEntries, row?.sampleEntry ?? null)}
          id="mapping-entry"
          {...form.register('sampleEntryId')}
        />
      </CashFlowMappingField>
    </>
  );
};

/**
 * QT-90 e: what names a preloaded row is read only. A refusal may still be about one of them, such as
 * 5d once the sample transaction lost its cash line: it is said there too.
 */
const LockedNameFields = ({
  row,
  propsOf,
}: Pick<ICashFlowMappingFormFieldsProps, 'propsOf'> & { row: ICashFlowMapping }) => {
  const { t } = useTranslation('cashFlowMapping');
  const facts = [
    ['direction', 'direction', t(`direction.${row.direction}`)],
    ['contraAccount', 'contraAccountId', composeRefText(row.contraAccount)],
    [
      'sampleEntry',
      'sampleEntryId',
      row.sampleEntry ? composeRefText(row.sampleEntry) : t('field.sampleEntryNone'),
    ],
  ] as const;
  return facts.map(([name, field, value]) => (
    <CashFlowMappingField
      key={name}
      id={`mapping-${name}`}
      label={t(`field.${name}`)}
      {...propsOf(field)}
    >
      <Input
        readOnly
        aria-invalid={propsOf(field).isInvalid}
        className={styles.readOnly}
        id={`mapping-${name}`}
        value={value}
      />
    </CashFlowMappingField>
  ));
};

/** Bảng 4.19a in its order; the line of B03 last, "Không tính" after the lines. */
export const CashFlowMappingFormFields = (props: ICashFlowMappingFormFieldsProps) => {
  const { t } = useTranslation('cashFlowMapping');
  const { form, row, choices, propsOf } = props;

  return (
    <div className={styles.formFields}>
      {row?.isSeeded ? <LockedNameFields propsOf={propsOf} row={row} /> : <NameFields {...props} />}
      <CashFlowMappingField
        isRequired
        id="mapping-indicator"
        label={t('field.indicator')}
        {...propsOf('indicatorId')}
      >
        <Select
          aria-invalid={propsOf('indicatorId').isInvalid}
          id="mapping-indicator"
          {...form.register('indicatorId')}
        >
          <SelectOption value="">{t('field.indicatorPlaceholder')}</SelectOption>
          {choices.indicators.map((indicator) => (
            <SelectOption key={indicator.id} value={indicator.id}>
              {composeRefText(indicator)}
            </SelectOption>
          ))}
          <SelectOption value={EXCLUDED_INDICATOR}>{t('target.excluded')}</SelectOption>
        </Select>
      </CashFlowMappingField>
    </div>
  );
};
