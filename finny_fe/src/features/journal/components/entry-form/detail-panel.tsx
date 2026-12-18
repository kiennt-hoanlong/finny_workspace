import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { cn, DateInput, Field, FieldLabel } from '@mindra-ui';

import { PartnerPicker } from '../pickers';
import { CatalogLookup, EmployeeLookup } from './catalog-lookups';
import formStyles from './entry-form.module.css';
import styles from './entry-lines.module.css';

import type { IPartnerListItem } from '@finny/shared';

import type { TEntrySideFormValues } from '../../form-schemas';
import type { TLineUsageKey } from './line-usage';
import type { ILineCatalogs } from './use-line-catalogs';

interface IDetailPanelProps {
  title: string;
  values: TEntrySideFormValues;
  /** The boxes to show, in order: those the account uses and the row of the table does not edit. */
  boxes: TLineUsageKey[];
  catalogs: ILineCatalogs;
  onChange: (patch: Partial<TEntrySideFormValues>) => void;
  /** The partner brings the due date with it (Bảng 4.2b row 16). */
  onPartnerChange: (partner: IPartnerListItem | null) => void;
}

const CATALOG_OF = {
  department: 'departments',
  expenseItem: 'expenseItems',
  fundSource: 'fundSources',
} as const;

/**
 * The boxes of a line the table has no column for: "Chi tiết bên Nợ", "Chi tiết bên Có" of a pair
 * (Figma 739:93758), "Chi tiết dòng" of a line in a foreign currency (D10). Each box shown is one
 * the account asks for, so each is marked required.
 */
export const DetailPanel = ({
  title,
  values,
  boxes,
  catalogs,
  onChange: change,
  onPartnerChange,
}: IDetailPanelProps) => {
  const { t } = useTranslation('journal');
  const id = useId();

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
            onValueChange={(_id, partner) => onPartnerChange(partner ?? null)}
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
        {title}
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
