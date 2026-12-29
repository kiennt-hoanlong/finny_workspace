import { useEffect, useState } from 'react';

import { ACCOUNT_QUERY_MAX_LENGTH, ECatalogStatusFilter } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Checkbox, LimitedInput, Select, SelectOption } from '@mindra-ui';

import { ACCOUNT_SEARCH_DEBOUNCE_MS } from '../config';
import { useAccountPageParams } from '../hooks';
import { ACCOUNT_FILTER_ALL, ACCOUNT_FLAG_FILTERS, ACCOUNT_TYPE_FILTERS } from '../search-params';
import styles from './account.module.css';

import type { TAccountFlagFilter } from '../search-params';

const FLAG_KEYS: Record<TAccountFlagFilter, string> = {
  all: 'filter.any',
  yes: 'filter.yes',
  no: 'filter.no',
};

/**
 * Search and filters of the chart (UC 4.1 bước 3, 4), kept in the URL. The search box shows the
 * text at once; the URL follows when typing pauses, or when the box is left.
 */
export const AccountFilters = () => {
  const { t } = useTranslation('account');
  const { t: tCommon } = useTranslation('common');
  const [params, setParams] = useAccountPageParams();
  const [text, setText] = useState(params.q);
  const [shownQ, setShownQ] = useState(params.q);

  if (params.q !== shownQ) {
    setShownQ(params.q);
    setText(params.q);
  }

  useEffect(() => {
    if (text === params.q) return undefined;
    const timer = window.setTimeout(() => {
      void setParams({ q: text || null });
    }, ACCOUNT_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, params.q, setParams]);

  const update = (patch: Parameters<typeof setParams>[0]): void => {
    void setParams(patch);
  };
  const optionText = (label: string, value: string): string => t('filter.option', { label, value });

  const searchNow = (): void => {
    if (text !== params.q) void setParams({ q: text || null });
  };

  return (
    <div className={styles.filters}>
      <LimitedInput
        aria-label={t('filter.search')}
        maxLength={ACCOUNT_QUERY_MAX_LENGTH}
        onBlur={searchNow}
        onChange={(event) => setText(event.target.value)}
        placeholder={t('filter.search')}
        type="search"
        value={text}
        wrapperClassName={styles.search}
        cutNote={tCommon('input.cut', {
          field: t('filter.searchField'),
          max: ACCOUNT_QUERY_MAX_LENGTH,
        })}
      />
      <Select
        aria-label={t('filter.type')}
        value={params.type}
        onChange={(event) =>
          update({ type: ACCOUNT_TYPE_FILTERS.find((v) => v === event.target.value) ?? null })
        }
      >
        {ACCOUNT_TYPE_FILTERS.map((value) => (
          <SelectOption key={value} value={value}>
            {value === ACCOUNT_FILTER_ALL
              ? optionText(t('filter.type'), t('filter.any'))
              : t(`type.${value}`)}
          </SelectOption>
        ))}
      </Select>
      <Select
        aria-label={t('filter.status')}
        value={params.status}
        onChange={(event) =>
          update({
            status:
              Object.values(ECatalogStatusFilter).find((v) => v === event.target.value) ?? null,
          })
        }
      >
        {Object.values(ECatalogStatusFilter).map((value) => (
          <SelectOption key={value} value={value}>
            {value === ECatalogStatusFilter.All ? t('filter.any') : t(`status.${value}`)}
          </SelectOption>
        ))}
      </Select>
      {(['isPostable', 'postingLocked'] as const).map((key) => (
        <Select
          key={key}
          aria-label={t(`filter.${key}`)}
          value={params[key]}
          onChange={(event) =>
            update({ [key]: ACCOUNT_FLAG_FILTERS.find((v) => v === event.target.value) ?? null })
          }
        >
          {ACCOUNT_FLAG_FILTERS.map((value) => (
            <SelectOption key={value} value={value}>
              {optionText(t(`filter.${key}`), t(FLAG_KEYS[value]))}
            </SelectOption>
          ))}
        </Select>
      ))}
      <label className={styles.check}>
        <Checkbox
          checked={params.ownOnly}
          onChange={(event) => update({ ownOnly: event.target.checked || null })}
        />
        {t('filter.ownOnly')}
      </label>
    </div>
  );
};
