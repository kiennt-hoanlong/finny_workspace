import { useId } from 'react';

import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatPartnerDuplicateSignals } from '../import-format';
import styles from './partner-import-suggestion-options.module.css';

import type { IPartnerDuplicateSuggestion } from '@finny/shared';
import type { TFunction } from 'i18next';

interface IPartnerImportSuggestionOptionsProps {
  rowNumber: number;
  suggestions: IPartnerDuplicateSuggestion[];
  /** The partner picked. */
  selectedId?: string;
  /** Left out for whoever may not choose: the partners are listed without radio buttons. */
  onSelect?: (id: string) => void;
}

/** The second line of a suggestion on a phone: "MST 0101234567 · khớp theo Mã số thuế, Tên". */
const formatSuggestionSummary = (
  { partner, signals }: IPartnerDuplicateSuggestion,
  t: TFunction<'partner'>,
): string =>
  [
    partner.taxCode ? t('list.taxCodeValue', { value: partner.taxCode }) : '',
    t('import.pending.matchedBy', { signals: formatPartnerDuplicateSignals(signals, t) }),
  ]
    .filter(Boolean)
    .join(' · ');

/**
 * The partners suggested for a row waiting for a choice (design 4.6, step 4): a grid from a
 * tablet up, which drops the tax code and the address on a tablet, one card per partner on a
 * phone. A radio button marks the pick, the first suggestion until the user picks another.
 */
export const PartnerImportSuggestionOptions = ({
  rowNumber,
  suggestions,
  selectedId,
  onSelect,
}: IPartnerImportSuggestionOptionsProps) => {
  const { t } = useTranslation('partner');
  const groupName = useId();

  const renderRadio = ({ partner }: IPartnerDuplicateSuggestion, name: string) =>
    onSelect ? (
      <input
        aria-label={t('duplicate.select', { code: partner.code })}
        checked={partner.id === selectedId}
        className={styles.radio}
        name={name}
        onChange={() => onSelect(partner.id)}
        type="radio"
      />
    ) : null;
  const renderName = ({ partner }: IPartnerDuplicateSuggestion) =>
    partner.status === EPartnerStatus.Inactive
      ? t('import.pending.inactiveName', { name: partner.name })
      : partner.name;
  const renderMerged = ({ matchedMerged }: IPartnerDuplicateSuggestion) =>
    matchedMerged ? (
      <span className={cn(styles.merged, 'mindra-text-xs-regular')}>
        {t('import.pending.matchedMerged', {
          partner: `${matchedMerged.code} ${matchedMerged.name}`,
        })}
      </span>
    ) : null;

  return (
    <div aria-label={t('import.pending.suggestions', { row: rowNumber })} role="group">
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            {onSelect ? (
              <GridHeaderCell className={styles.pick}>
                <span className={styles.hidden}>{t('import.pending.pickColumn')}</span>
              </GridHeaderCell>
            ) : null}
            <GridHeaderCell className={styles.code}>{t('list.column.code')}</GridHeaderCell>
            <GridHeaderCell>{t('list.column.name')}</GridHeaderCell>
            <GridHeaderCell className={cn(styles.taxCode, styles.wideOnly)}>
              {t('list.column.taxCode')}
            </GridHeaderCell>
            <GridHeaderCell className={cn(styles.address, styles.wideOnly)}>
              {t('field.address')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.signals}>
              {t('import.pending.signalsColumn')}
            </GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {suggestions.map((suggestion) => (
            <GridRow
              key={suggestion.partner.id}
              className={cn(onSelect && styles.option)}
              // A row that cannot be picked announces no selection state.
              isSelected={onSelect ? suggestion.partner.id === selectedId : undefined}
              onClick={onSelect ? () => onSelect(suggestion.partner.id) : undefined}
            >
              {onSelect ? (
                <GridCell>{renderRadio(suggestion, `${groupName}-grid`)}</GridCell>
              ) : null}
              <GridCell className={styles.wrap}>{suggestion.partner.code}</GridCell>
              <GridCell className={styles.wrap}>
                <span className={styles.name}>
                  {renderName(suggestion)}
                  {renderMerged(suggestion)}
                </span>
              </GridCell>
              <GridCell className={styles.wideOnly}>{suggestion.partner.taxCode}</GridCell>
              <GridCell className={styles.wideOnly} title={suggestion.partner.address ?? undefined}>
                {suggestion.partner.address}
              </GridCell>
              <GridCell className={styles.wrap}>
                {formatPartnerDuplicateSignals(suggestion.signals, t)}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
      <ul className={styles.cards}>
        {suggestions.map((suggestion) => (
          <li key={suggestion.partner.id}>
            <label
              className={cn(
                styles.card,
                onSelect && styles.pickable,
                suggestion.partner.id === selectedId && suggestions.length > 1 && styles.picked,
              )}
            >
              <span className={styles.cardText}>
                <span className="mindra-text-sm-medium">
                  {suggestion.partner.code} · {renderName(suggestion)}
                </span>
                <span className={cn(styles.summary, 'mindra-text-xs-regular')}>
                  {formatSuggestionSummary(suggestion, t)}
                </span>
                {renderMerged(suggestion)}
              </span>
              {renderRadio(suggestion, `${groupName}-cards`)}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
};
