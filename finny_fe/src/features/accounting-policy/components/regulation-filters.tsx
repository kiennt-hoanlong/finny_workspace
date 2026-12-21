import { ERegulationTopic } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Checkbox, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useAccountingPolicyParams } from '../hooks';
import { REGULATION_TOPIC_ALL } from '../search-params';
import styles from './accounting-policy.module.css';

import type { ChangeEvent } from 'react';

const TOPICS = [REGULATION_TOPIC_ALL, ...Object.values(ERegulationTopic)] as const;

const isTopicFilter = (value: string): value is (typeof TOPICS)[number] =>
  TOPICS.some((topic) => topic === value);

/** Quy chế bước 1: by topic (every topic by default) and "Thiếu tệp", kept in the URL. */
export const RegulationFilters = () => {
  const { t } = useTranslation('accountingPolicy');
  const [params, setParams] = useAccountingPolicyParams();
  const handleTopic = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.currentTarget;
    if (isTopicFilter(value)) void setParams({ topic: value });
  };

  return (
    <>
      <Field className={styles.filterField}>
        <FieldLabel htmlFor="regulation-topic-filter">{t('regulation.filter.topic')}</FieldLabel>
        <Select id="regulation-topic-filter" onChange={handleTopic} value={params.topic}>
          {TOPICS.map((topic) => (
            <SelectOption key={topic} value={topic}>
              {t(`topic.${topic}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <label className={styles.inline} htmlFor="regulation-missing-filter">
        <Checkbox
          checked={params.missingFile}
          id="regulation-missing-filter"
          onChange={(event) => {
            void setParams({ missingFile: event.currentTarget.checked });
          }}
        />
        <span className="mindra-text-sm-regular">{t('regulation.filter.missingFile')}</span>
      </label>
    </>
  );
};
