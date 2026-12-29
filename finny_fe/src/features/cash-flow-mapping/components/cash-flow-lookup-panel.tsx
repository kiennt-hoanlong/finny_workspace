import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { SharedAccountLookup } from '@/features/account';
import { ChoiceReadNotice, ReadFailure } from '@/features/approval';
import { useKeptRead } from '@/lib';
import { Badge, Button, Card, cn } from '@mindra-ui';

import { composeLookupText, composeMappingName, getMappingParts } from '../cash-flow-mapping-view';
import { useCashFlowMappingChoicesQuery } from '../hooks';
import { useCashFlowLookup } from '../use-cash-flow-lookup';
import { useCashFlowMappingErrorText } from '../use-cash-flow-mapping-error-text';
import { CashFlowMappingField } from './cash-flow-mapping-field';
import { DirectionSelect, SampleEntrySelect } from './cash-flow-mapping-selects';
import styles from './cash-flow-mapping.module.css';

import type { ICashFlowLookup } from '@finny/shared';

import type { TCashFlowLookupForm } from '../use-cash-flow-lookup';

/** The three choices; 3a and 3b under the field they are about. */
const LookupFields = ({ form }: { form: TCashFlowLookupForm }) => {
  const { t } = useTranslation('cashFlowMapping');
  const errorText = useCashFlowMappingErrorText();
  const choices = useKeptRead(useCashFlowMappingChoicesQuery(), { isKeptWhenRefused: true });
  const {
    field: { ref, value, onBlur, onChange },
  } = useController({ control: form.control, name: 'accountId' });
  const { errors } = form.formState;
  const sentenceOf = (message: string | undefined) => (message ? t(message) : null);

  return (
    <>
      <CashFlowMappingField
        isRequired
        errorText={sentenceOf(errors.direction?.message)}
        id="cash-flow-lookup-direction"
        isInvalid={Boolean(errors.direction)}
        label={t('field.direction')}
      >
        <DirectionSelect
          aria-invalid={Boolean(errors.direction)}
          id="cash-flow-lookup-direction"
          {...form.register('direction')}
        />
      </CashFlowMappingField>
      <CashFlowMappingField
        isRequired
        errorText={sentenceOf(errors.accountId?.message)}
        id="cash-flow-lookup-account"
        isInvalid={Boolean(errors.accountId)}
        label={t('field.contraAccount')}
      >
        <SharedAccountLookup
          ref={ref}
          aria-invalid={Boolean(errors.accountId)}
          id="cash-flow-lookup-account"
          onBlur={onBlur}
          onChoose={onChange}
          value={value}
        />
      </CashFlowMappingField>
      <CashFlowMappingField id="cash-flow-lookup-entry" label={t('field.sampleEntry')}>
        <SampleEntrySelect
          entries={choices.data?.sampleEntries ?? []}
          id="cash-flow-lookup-entry"
          {...form.register('sampleEntryId')}
        />
        <ChoiceReadNotice describeError={errorText} reads={[choices]} />
      </CashFlowMappingField>
    </>
  );
};

/** The line the cash line would take, and the row that decided it. */
const LookupResult = ({ result }: { result: ICashFlowLookup }) => {
  const { t } = useTranslation('cashFlowMapping');
  const { mapping } = result;
  return (
    <dl className={styles.result} role="status">
      <dt className={styles.hint}>{t('lookup.result')}</dt>
      <dd className={cn(styles.resultValue, 'mindra-text-sm-semibold')}>
        {composeLookupText(t, result)}
      </dd>
      {mapping ? (
        <>
          <dt className={styles.hint}>{t('lookup.matched')}</dt>
          <dd className={styles.resultValue}>
            <span>{composeMappingName(t, getMappingParts(mapping))}</span>
            <Badge variant={mapping.isSeeded ? 'secondary' : 'outline'}>
              {t(mapping.isSeeded ? 'badge.seeded' : 'badge.custom')}
            </Badge>
          </dd>
        </>
      ) : null}
    </dl>
  );
};

/** "Thử tra" beside the table (4.19 bước 3; Figma 757:32430): reads the mapping, saves nothing. */
export const CashFlowLookupPanel = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation('cashFlowMapping');
  const errorText = useCashFlowMappingErrorText();
  const { form, handleSubmit, isPending, error, retry, result } = useCashFlowLookup();

  return (
    <Card aria-label={t('lookup.title')} className={cn(styles.card, styles.panel)} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>{t('lookup.title')}</h2>
        <p className={cn(styles.cardHint, 'mindra-text-sm-regular')}>{t('lookup.hint')}</p>
      </div>
      <form noValidate className={styles.panelForm} onSubmit={handleSubmit}>
        <LookupFields form={form} />
        <div className={styles.panelActions}>
          <Button disabled={isPending} type="submit">
            {t('action.lookUp')}
          </Button>
          <Button onClick={onClose} type="button" variant="outline">
            {t('action.close')}
          </Button>
        </div>
        {error ? <ReadFailure describeError={errorText} error={error} onRetry={retry} /> : null}
        {result ? <LookupResult result={result} /> : null}
      </form>
    </Card>
  );
};
