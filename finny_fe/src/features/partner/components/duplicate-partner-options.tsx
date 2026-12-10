import { useId } from 'react';

import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatPartnerDuplicateSignals, formatPartnerDuplicateSummary } from '../format';
import styles from './duplicate-partner-options.module.css';

import type { IPartnerDuplicateSuggestion } from '@finny/shared';

interface IDuplicatePartnerOptionsProps {
  suggestions: IPartnerDuplicateSuggestion[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** The choice is fixed: "Dùng đối tác này" is being saved for the partner picked. */
  disabled?: boolean;
}

/**
 * The partners offered by the "Có phải là …?" dialog (design 4.2, QT-21 d): a grid from a tablet
 * up, which drops the tax code and the address on a tablet, one card per partner on a phone. A
 * radio button marks the pick, the first partner until the user picks another.
 */
export const DuplicatePartnerOptions = ({
  suggestions,
  selectedId,
  onSelect,
  disabled = false,
}: IDuplicatePartnerOptionsProps) => {
  const { t } = useTranslation('partner');
  const groupName = useId();
  // The design draws the only partner as a plain card: a card stands out once there is a choice.
  const hasChoice = suggestions.length > 1;

  const renderRadio = ({ partner }: IPartnerDuplicateSuggestion, name: string) => (
    <input
      aria-label={t('duplicate.select', { code: partner.code })}
      checked={partner.id === selectedId}
      className={styles.radio}
      disabled={disabled}
      name={name}
      onChange={() => onSelect(partner.id)}
      type="radio"
    />
  );
  const renderName = ({ partner }: IPartnerDuplicateSuggestion) =>
    partner.status === EPartnerStatus.Inactive
      ? t('duplicate.inactiveName', { name: partner.name })
      : partner.name;
  // QT-21 f: what matched is a partner merged into this one.
  const renderMerged = ({ matchedMerged }: IPartnerDuplicateSuggestion) =>
    matchedMerged ? (
      <span className={cn(styles.merged, 'mindra-text-xs-regular')}>
        {t('duplicate.matchedMerged', { code: matchedMerged.code })}
      </span>
    ) : null;

  return (
    <div aria-label={t('duplicate.suggestions')} className={styles.options} role="group">
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            <GridHeaderCell type="checkbox">
              <span className={styles.hidden}>{t('duplicate.pickColumn')}</span>
            </GridHeaderCell>
            <GridHeaderCell className={styles.code}>{t('list.column.code')}</GridHeaderCell>
            <GridHeaderCell>{t('list.column.name')}</GridHeaderCell>
            <GridHeaderCell className={cn(styles.taxCode, styles.wideOnly)}>
              {t('list.column.taxCode')}
            </GridHeaderCell>
            <GridHeaderCell className={cn(styles.address, styles.wideOnly)}>
              {t('field.address')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.signals}>
              {t('duplicate.signalsColumn')}
            </GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {suggestions.map((suggestion) => (
            <GridRow
              key={suggestion.partner.id}
              className={styles.option}
              isSelected={suggestion.partner.id === selectedId}
              onClick={disabled ? undefined : () => onSelect(suggestion.partner.id)}
            >
              <GridCell className={styles.pick} type="checkbox">
                {renderRadio(suggestion, `${groupName}-grid`)}
              </GridCell>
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
                hasChoice && suggestion.partner.id === selectedId && styles.picked,
              )}
            >
              <span className={styles.cardText}>
                <span className="mindra-text-sm-medium">
                  {suggestion.partner.code} · {renderName(suggestion)}
                </span>
                <span className={cn(styles.summary, 'mindra-text-xs-regular')}>
                  {formatPartnerDuplicateSummary(suggestion, t)}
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
