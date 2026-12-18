import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { cn, DateInput, Field, FieldLabel } from '@mindra-ui';

import { PartnerPicker } from '../pickers';
import { CatalogLookup, EmployeeLookup } from './catalog-lookups';
import formStyles from './entry-form.module.css';
import styles from './entry-lines.module.css';

import type { TEntrySideFormValues } from '../../form-schemas';
import type { TLineUsageKey, TPairSide } from './line-usage';
import type { TEntryPairsApi } from './use-entry-pairs';
import type { ILineCatalogs } from './use-line-catalogs';

interface IPairSidePanelProps {
  index: number;
  side: TPairSide;
  values: TEntrySideFormValues;
  /** The boxes to show, in order: those the account of the side uses and the row does not edit. */
  boxes: TLineUsageKey[];
  catalogs: ILineCatalogs;
  pairs: TEntryPairsApi;
}

const CATALOG_OF = {
  department: 'departments',
  expenseItem: 'expenseItems',
  fundSource: 'fundSources',
} as const;

/**
 * "Chi tiết bên Nợ" or "Chi tiết bên Có" of a pair (Figma 739:93758). Each box shown is one the
 * account asks for, so each is marked required.
 */
export const PairSidePanel = ({
  index,
  side,
  values,
  boxes,
  catalogs,
  pairs,
}: IPairSidePanelProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const change = (patch: Partial<TEntrySideFormValues>): void =>
    pairs.changeSide(index, side, patch);

  const renderBox = (box: TLineUsageKey) => {
    const boxId = `${id}-${box}`;
    const label = t(`entryForm.lines.${box}`);
    switch (box) {
      case 'partner':
        return (
          <PartnerPicker
            isActiveOnly
            isClearable
            id={boxId}
            onValueChange={(_id, partner) => pairs.changePartner(index, side, partner ?? null)}
            selected={values.partner}
            value={values.partner?.id ?? null}
          />
        );
      case 'employee':
        return (
          <EmployeeLookup
            id={boxId}
            label={label}
            onChange={(employee) => change({ employee })}
            value={values.employee}
          />
        );
      case 'dueDate':
        return (
          <DateInput
            id={boxId}
            onValueChange={(dueDate) => change({ dueDate })}
            pickerLabel={t('entryForm.general.pickDate')}
            value={values.dueDate}
          />
        );
      default:
        return (
          <CatalogLookup
            id={boxId}
            label={label}
            onChange={(ref) => change({ [box]: ref })}
            options={catalogs[CATALOG_OF[box]]}
            value={values[box]}
          />
        );
    }
  };

  return (
    <section aria-labelledby={`${id}-title`} className={styles.side}>
      <h3 className={cn(styles.sideTitle, 'mindra-text-sm-semibold')} id={`${id}-title`}>
        {t(`entryForm.pairs.${side}Detail`)}
      </h3>
      {boxes.length === 0 ? (
        <p className={cn(styles.notes, 'mindra-text-xs-regular')}>
          {t('entryForm.pairs.noDetail')}
        </p>
      ) : null}
      {boxes.map((box) => (
        <Field key={box}>
          <FieldLabel className={formStyles.required} htmlFor={`${id}-${box}`}>
            {t(`entryForm.lines.${box}`)}
          </FieldLabel>
          {renderBox(box)}
        </Field>
      ))}
    </section>
  );
};
