import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatPartnerTaxAndAddress } from '../format';
import styles from './duplicate-partner-options.module.css';

import type { IPartner } from '@finny/shared';

interface IDuplicatePartnerOptionsProps {
  matches: IPartner[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** The choice is fixed: "Dùng đối tác này" is being saved for the partner picked. */
  disabled?: boolean;
}

/**
 * The partners offered by the "Có phải là …?" dialog of design 4.2: a grid from a tablet up
 * (the tablet leaves out the address), one card per partner on a phone. The row or card picked
 * is highlighted; its radio button is there for the keyboard and screen readers only.
 */
export const DuplicatePartnerOptions = ({
  matches,
  selectedId,
  onSelect,
  disabled = false,
}: IDuplicatePartnerOptionsProps) => {
  const { t } = useTranslation('partner');
  const groupName = useId();
  // The design draws the only match as a plain card: a card stands out once there is a choice.
  const hasChoice = matches.length > 1;

  const renderRadio = (partner: IPartner, name: string) => (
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

  return (
    <div aria-label={t('duplicate.matches')} role="group">
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.code}>{t('list.column.code')}</GridHeaderCell>
            <GridHeaderCell>{t('list.column.name')}</GridHeaderCell>
            <GridHeaderCell className={styles.taxCode}>{t('list.column.taxCode')}</GridHeaderCell>
            <GridHeaderCell className={styles.address}>{t('field.address')}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {matches.map((partner) => (
            <GridRow
              key={partner.id}
              className={styles.option}
              isSelected={partner.id === selectedId}
              onClick={disabled ? undefined : () => onSelect(partner.id)}
            >
              <GridCell>
                {renderRadio(partner, `${groupName}-grid`)}
                {partner.code}
              </GridCell>
              <GridCell title={partner.name}>{partner.name}</GridCell>
              <GridCell>{partner.taxCode}</GridCell>
              <GridCell className={styles.address} title={partner.address ?? undefined}>
                {partner.address}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
      <ul className={styles.cards}>
        {matches.map((partner) => (
          <li key={partner.id}>
            <label
              className={cn(styles.card, hasChoice && partner.id === selectedId && styles.picked)}
            >
              {renderRadio(partner, `${groupName}-cards`)}
              <span className="mindra-text-sm-medium">
                {partner.code} · {partner.name}
              </span>
              <span className={cn(styles.summary, 'mindra-text-xs-regular')}>
                {formatPartnerTaxAndAddress(partner, t)}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
};
