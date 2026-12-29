import { useId } from 'react';

import { EMisaEntryLabel, EMisaEntryState } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Button, Field, FieldLabel, Popover, Select, SelectOption } from '@mindra-ui';

import { getMisaFilters } from '../search-params';
import { useGeneralJournalParams } from '../use-general-journal-params';
import styles from './book-toolbar.module.css';

const STATES = Object.values(EMisaEntryState);
const LABELS = Object.values(EMisaEntryLabel);

/**
 * "Bộ lọc khác" of the journal in the MISA version (UC 4.18 bước 1; Figma 1680:304636): by the
 * state of the entries and by a label. The button counts the filters that are on. Every change goes
 * back to page 1.
 */
export const GeneralJournalMoreFilters = () => {
  const { t } = useTranslation('journalBook');
  const stateId = useId();
  const labelId = useId();
  const [params, setParams] = useGeneralJournalParams();
  const { misaState, misaLabel } = getMisaFilters(params);
  const total = [misaState, misaLabel].filter(Boolean).length;

  return (
    <Popover
      className={styles.morePanel}
      label={t('standing.moreFilters')}
      trigger={
        <Button type="button" variant="outline">
          {total > 0 ? t('standing.moreFiltersOn', { total }) : t('standing.moreFilters')}
        </Button>
      }
    >
      <Field>
        <FieldLabel htmlFor={stateId}>{t('standing.state')}</FieldLabel>
        <Select
          id={stateId}
          value={misaState ?? ''}
          onChange={(event) => {
            const chosen = STATES.find((state) => state === event.target.value);
            void setParams({ misaState: chosen ?? null, page: null });
          }}
        >
          <SelectOption value="">{t('standing.all')}</SelectOption>
          {STATES.map((state) => (
            <SelectOption key={state} value={state}>
              {t(`standing.stateValue.${state}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={labelId}>{t('standing.label')}</FieldLabel>
        <Select
          id={labelId}
          value={misaLabel ?? ''}
          onChange={(event) => {
            const chosen = LABELS.find((label) => label === event.target.value);
            void setParams({ misaLabel: chosen ?? null, page: null });
          }}
        >
          <SelectOption value="">{t('standing.all')}</SelectOption>
          {LABELS.map((label) => (
            <SelectOption key={label} value={label}>
              {t(`standing.labelValue.${label}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
    </Popover>
  );
};
