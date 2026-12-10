import { useId } from 'react';

import { EPartnerStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatPartnerDuplicateSignals, formatPartnerDuplicateSummary } from '../format';
import styles from './duplicate-partner-options.module.css';

import type { IPartnerDuplicateSuggestion } from '@finny/shared';

interface IDuplicatePartnerOptionsProps {
  suggestions: IPartnerDuplicateSuggestion[];
  /** Names the list: "Đối tác gợi ý", or the row it is for on the import page. */
  label: string;
  /**
   * Where the list is shown, which gives its columns their widths: the "Có phải là …?" dialog
   * (design 4.2), where the list also scrolls, or a row awaiting a choice (design 4.6).
   */
  layout: 'dialog' | 'pendingRow';
  /** The partner picked. */
  selectedId?: string;
  /** Left out for whoever may not choose: the partners are listed without radio buttons. */
  onSelect?: (id: string) => void;
  /** The choice is fixed: "Dùng đối tác này" is being saved for the partner picked. */
  disabled?: boolean;
}

/**
 * The partners offered as likely duplicates (QT-21 d), wherever they are offered: a grid from a
 * tablet up, which drops the tax code and the address on a tablet, one card per partner on a
 * phone. A radio button marks the pick, the first partner until the user picks another.
 */
export const DuplicatePartnerOptions = ({
  suggestions,
  label,
  layout,
  selectedId,
  onSelect,
  disabled = false,
}: IDuplicatePartnerOptionsProps) => {
  const { t } = useTranslation('partner');
  const groupName = useId();
  // The design draws the only partner as a plain card: a card stands out once there is a choice.
  const hasChoice = suggestions.length > 1;
  // A row takes the click too, unless the choice is fixed or not the user's to make.
  const pickRow = disabled ? undefined : onSelect;

  const renderRadio = ({ partner }: IPartnerDuplicateSuggestion, name: string) =>
    onSelect ? (
      <input
        aria-label={t('duplicate.select', { code: partner.code })}
        checked={partner.id === selectedId}
        className={styles.radio}
        disabled={disabled}
        name={name}
        onChange={() => onSelect(partner.id)}
        type="radio"
      />
    ) : null;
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
    <div aria-label={label} className={styles[layout]} role="group">
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            {onSelect ? (
              <GridHeaderCell className={styles.pick} type="checkbox">
                <span className={styles.hidden}>{t('duplicate.pickColumn')}</span>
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
              {t('duplicate.signalsColumn')}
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
              onClick={pickRow ? () => pickRow(suggestion.partner.id) : undefined}
            >
              {onSelect ? (
                <GridCell className={styles.pick} type="checkbox">
                  {renderRadio(suggestion, `${groupName}-grid`)}
                </GridCell>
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
