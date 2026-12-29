import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { FiltersFailure, OptionFilter } from '@/features/list-filter';
import { cn, Field, FieldLabel, SelectOption } from '@mindra-ui';

import { formatPartnerLabel } from '../format';
import { toPartnerListQuery } from '../search-params';
import { usePartnerGroupsQuery } from '../use-partner-groups';
import { usePartnerListParams, usePartnersQuery } from '../use-partner-list';
import styles from './partner-list-toolbar.module.css';

/** Value of the option that keeps every partner, in a group or in none: a select has no `null`. */
const ALL = '';

/** "Nhóm đối tác" (QT-35): the partners in one group. */
export const PartnerGroupFilter = () => {
  const { t } = useTranslation('partner');
  const id = useId();
  const [{ group }, setParams] = usePartnerListParams();
  const { data: groups, isFetching } = usePartnerGroupsQuery();

  return (
    <Field className={cn(styles.filter, styles.group)}>
      <FieldLabel htmlFor={id}>{t('list.filter.group')}</FieldLabel>
      <OptionFilter
        className={styles.select}
        composeText={(value) => value}
        id={id}
        isReading={isFetching}
        offered={groups?.map((option) => option.id)}
        value={group ?? ALL}
        onChange={(event) => {
          void setParams({ group: event.target.value || null, page: null });
        }}
      >
        <SelectOption value={ALL}>{t('list.filter.all')}</SelectOption>
        {groups?.map((option) => (
          <SelectOption key={option.id} value={option.id}>
            {formatPartnerLabel(option)}
          </SelectOption>
        ))}
      </OptionFilter>
    </Field>
  );
};

/** Why the groups to filter by could not be read, unless the list says it already. */
export const PartnerGroupFilterFailure = () => {
  const [params] = usePartnerListParams();
  const list = usePartnersQuery(toPartnerListQuery(params));
  return <FiltersFailure list={list} read={usePartnerGroupsQuery()} />;
};
