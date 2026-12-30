import {
  EBooksVersion,
  EMisaEntryLabel,
  EMisaEntryState,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  AccountFilterField,
  CatalogFilterField,
  PartyFilterField,
  useBookFilterLookupsQuery,
} from '@/features/journal';

import { countMoreFilters, ENTRY_KIND_FILTERS } from '../search-params';
import { useGeneralJournalParams } from '../use-general-journal-params';
import { BookMoreFilters } from './book-more-filters';
import styles from './book-toolbar.module.css';
import { FilterChoiceField } from './filter-choice-field';

import type { TGeneralJournalParams } from '../search-params';

const STATES = Object.values(EMisaEntryState);
const LABELS = Object.values(EMisaEntryLabel);

interface IFilterFieldsProps {
  params: TGeneralJournalParams;
  /** Told the box that changed. */
  onChange: (patch: Partial<TGeneralJournalParams>) => void;
}

/** "Trạng thái" and "Nhãn" of the MISA version (UC 4.18 bước 1): the original has neither. */
const MisaFilterFields = ({ params: { misaState, misaLabel }, onChange }: IFilterFieldsProps) => {
  const { t } = useTranslation('journalBook');
  return (
    <>
      <FilterChoiceField
        label={t('standing.state')}
        onValueChange={(chosen) => onChange({ misaState: chosen })}
        options={STATES.map((state) => ({ value: state, text: t(`standing.stateValue.${state}`) }))}
        value={misaState}
      />
      <FilterChoiceField
        label={t('standing.label')}
        onValueChange={(chosen) => onChange({ misaLabel: chosen })}
        options={LABELS.map((label) => ({ value: label, text: t(`standing.labelValue.${label}`) }))}
        value={misaLabel}
      />
    </>
  );
};

/** The six boxes both versions have, in the order of the design. */
const JournalFilterFields = ({ params, onChange }: IFilterFieldsProps) => {
  const { t } = useTranslation('journalBook');
  const { data, isPending } = useBookFilterLookupsQuery();
  const isMisa = params.version === EBooksVersion.Misa;

  return (
    <>
      <FilterChoiceField
        // The MISA version has a state of its own, which goes by the plain name.
        label={isMisa ? t('moreFilters.originalStatus') : t('moreFilters.status')}
        onValueChange={(status) => onChange({ status })}
        value={params.status}
        options={ON_BOOK_ENTRY_STATUSES.map((status) => ({
          value: status,
          text: t(`status.${status}`),
        }))}
      />
      <FilterChoiceField
        label={t('moreFilters.kind')}
        onValueChange={(kind) => onChange({ kind })}
        options={ENTRY_KIND_FILTERS.map((kind) => ({ value: kind, text: t(`entry.kind.${kind}`) }))}
        value={params.kind}
      />
      <CatalogFilterField
        catalog="documentTypes"
        label={t('moreFilters.documentType')}
        onValueChange={(documentType) => onChange({ documentType })}
        value={params.documentType}
      />
      <AccountFilterField
        label={t('moreFilters.account')}
        onValueChange={(account) => onChange({ account })}
        value={params.account}
      />
      <PartyFilterField
        label={t('moreFilters.party')}
        onValueChange={onChange}
        value={{ partner: params.partner, employee: params.employee }}
      />
      <FilterChoiceField
        isLoading={isPending}
        label={t('moreFilters.createdBy')}
        onValueChange={(createdBy) => onChange({ createdBy })}
        options={(data?.authors ?? []).map(({ id, name }) => ({ value: id, text: name }))}
        value={params.createdBy}
      />
    </>
  );
};

/**
 * "Bộ lọc khác" of "Sổ Nhật ký chung" (UC 4.7 bước 8; Figma 3424:604285). The MISA version has the
 * filters of the original, and its own state and labels before them (UC 4.18 bước 1), which no
 * design draws. The button counts the boxes in use. Every change goes back to page 1.
 */
export const GeneralJournalMoreFilters = () => {
  const [params, setParams] = useGeneralJournalParams();
  const change = (patch: Partial<TGeneralJournalParams>): void => {
    void setParams({ ...patch, page: null });
  };

  return (
    <BookMoreFilters className={styles.more} total={countMoreFilters(params)}>
      {params.version === EBooksVersion.Misa ? (
        <MisaFilterFields onChange={change} params={params} />
      ) : null}
      <JournalFilterFields onChange={change} params={params} />
    </BookMoreFilters>
  );
};
