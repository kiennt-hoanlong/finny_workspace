import { useEffect, useRef, useState } from 'react';

import { isWalkInPartner, PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextWithCode, useDebouncedValue } from '@/lib';
import { Badge, cn, Field, FieldError, FieldLabel, Lookup } from '@mindra-ui';

import { formatPartnerMergeCandidate } from '../format';
import { PARTNER_SEARCH_DEBOUNCE_MS } from '../search-params';
import { usePartnersQuery } from '../use-partner-list';
import formStyles from './partner-form.module.css';
import styles from './partner-merge-picker.module.css';

import type { IPartner } from '@finny/shared';
import type { KeyboardEvent, Ref } from 'react';

import type { ILookupOption, TLookupFilter } from '@mindra-ui';

/** Rows the list offers at most, by code: a longer search narrows them down. */
const PARTNER_PICKER_LIMIT = 20;

interface IPartnerMergePickerProps {
  /** Id of the combobox, which the label and the hint point at. */
  id: string;
  name: string;
  /** Id of the partner picked; `''` before a pick. */
  value: string;
  /** A partner other than the one picked was taken from the list. */
  onPick: (partnerId: string) => void;
  onBlur: () => void;
  ref?: Ref<HTMLInputElement>;
  /** Translated message of what is wrong with the pick. */
  error?: string;
}

const toOption = ({ id, code, name }: IPartner): ILookupOption => ({ value: id, code, name });

/**
 * Field "Đối tác thứ hai" of design 4.9 Bước 2 (Figma 739:109436), and the card of the partner
 * picked under it (739:109450). The server searches (UC 4.1 step 3) once typing pauses, merged
 * partners left out (1b), and "Khách lẻ" here (1e). The page's own partner stays in the list: the
 * form refuses it once picked (1a), and no card shows then.
 */
export const PartnerMergePicker = ({
  id,
  name,
  value,
  onPick,
  onBlur,
  ref,
  error,
}: IPartnerMergePickerProps) => {
  const { t } = useTranslation('partner');
  const fieldRef = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  // The row the user took, as it was then: the list moves on with each search.
  const [picked, setPicked] = useState<IPartner | null>(null);
  const query = text.trim();
  const debounced = useDebouncedValue(query, PARTNER_SEARCH_DEBOUNCE_MS);
  const search = usePartnersQuery({
    q: debounced || undefined,
    isMerged: false,
    limit: PARTNER_PICKER_LIMIT,
  });
  const results = (search.data?.items ?? []).filter((partner) => !isWalkInPartner(partner));
  // Rows of an earlier search do not answer what is typed now.
  const isLoading = search.isPending || search.isPlaceholderData || query !== debounced;
  const resultIds = new Set(results.map((partner) => partner.id));
  // The field shows the code of the partner picked, so that partner is always an option. While
  // loading it is the only one: Enter cannot take a row hidden behind "Đang tải…".
  const listed = picked && !resultIds.has(picked.id) ? [...results, picked] : results;
  const pickedOnly = picked ? [picked] : [];
  const options = (isLoading ? pickedOnly : listed).map(toOption);
  // The server matched the rows on more than their code and name: none of them is hidden.
  const isListed: TLookupFilter = (option) => !isLoading && resultIds.has(option.value);
  const getSearchErrorText = (searchError: Error): string => {
    const { key, code } = getErrorTextWithCode(searchError);
    return t(key, { ns: 'common', code });
  };
  const emptyText = search.error ? getSearchErrorText(search.error) : t('merge.suggest.noResult');
  const hintId = `${id}-hint`;

  // The lookup drops what was typed each time its list closes (a pick, Escape, a press on its ▾
  // or edge, the focus leaving) and tells no one: only the field's `aria-expanded` shows it. The
  // search drops it too, so the list opens again on every partner, not on a search the field no
  // longer shows.
  useEffect(() => {
    const combobox = fieldRef.current?.querySelector('[role="combobox"]');
    if (!combobox) return undefined;
    const observer = new MutationObserver(() => {
      if (combobox.getAttribute('aria-expanded') !== 'true') setText('');
    });
    observer.observe(combobox, { attributeFilter: ['aria-expanded'] });
    return () => {
      observer.disconnect();
    };
  }, []);

  const handleValueChange = (next: string | null): void => {
    const partner = results.find((item) => item.id === next);
    if (!partner || partner.id === value) return;
    setPicked(partner);
    onPick(partner.id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Enter in an open list with no row to take (still loading, or nothing found) would send the
    // form. The lookup has taken Enter itself when a row was there.
    const isOpen = event.currentTarget.getAttribute('aria-expanded') === 'true';
    if (event.key === 'Enter' && isOpen && !event.defaultPrevented) event.preventDefault();
  };

  return (
    <>
      <Field ref={fieldRef} data-invalid={Boolean(error)}>
        <FieldLabel className={formStyles.required} htmlFor={id}>
          {t('merge.secondPartner')}
        </FieldLabel>
        <Lookup
          ref={ref}
          aria-required
          aria-describedby={hintId}
          aria-invalid={Boolean(error)}
          className={styles.lookup}
          codeLabel={t('list.column.code')}
          emptyText={emptyText}
          filterOption={isListed}
          id={id}
          isLoading={isLoading}
          loadingText={t('common:loading')}
          maxLength={PARTNER_SEARCH_MAX_LENGTH}
          name={name}
          nameLabel={t('list.column.name')}
          onBlur={onBlur}
          onKeyDown={handleKeyDown}
          onQueryChange={setText}
          onValueChange={handleValueChange}
          options={options}
          value={value}
        />
        <p className={cn(formStyles.hint, 'mindra-text-xs-regular')} id={hintId}>
          {t('merge.suggest.hint')}
        </p>
        <FieldError>{error}</FieldError>
      </Field>
      {picked && !error ? (
        <div className={styles.card}>
          <div className={styles.text}>
            <span className="mindra-text-sm-medium">
              {picked.code} · {picked.name}
            </span>
            <span className={cn(styles.summary, 'mindra-text-xs-regular')}>
              {formatPartnerMergeCandidate(picked, t)}
            </span>
          </div>
          <Badge className={styles.badge}>{t('merge.selected')}</Badge>
        </div>
      ) : null}
    </>
  );
};
