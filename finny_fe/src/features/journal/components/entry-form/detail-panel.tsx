import { Fragment, useId } from 'react';

import { useTranslation } from 'react-i18next';

import { cn, DateInput, Field, FieldLabel } from '@mindra-ui';

import { PartnerPicker } from '../pickers';
import { CatalogLookup, EmployeeLookup } from './catalog-lookups';
import formStyles from './entry-form.module.css';
import styles from './entry-lines.module.css';
import { isAskedFor, isProjectCost } from './line-usage';
import { ProjectFields } from './project-fields';

import type { IAccountView, IPartnerListItem } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

import type { TEntrySideFormValues } from '../../form-schemas';
import type { TLineUsageKey } from './line-usage';
import type { ILineCatalogs } from './use-line-catalogs';

interface IDetailPanelProps {
  title: string;
  values: TEntrySideFormValues;
  /** Of the line: it says which boxes have to be filled, and which fund sources are listed. */
  account: IAccountView | undefined;
  /** The boxes to show, in order: those the account uses and the row of the table does not edit. */
  boxes: TLineUsageKey[];
  catalogs: ILineCatalogs;
  onChange: (patch: Partial<TEntrySideFormValues>) => void;
  /** The partner brings the due date with it (Bảng 4.2b row 16). */
  onPartnerChange: (partner: IPartnerListItem | null) => void;
}

/**
 * The boxes of a line the table has no column for: "Chi tiết bên Nợ", "Chi tiết bên Có" of a pair
 * (Figma 739:93758), "Chi tiết dòng" of a line in a foreign currency (D10). Those the account asks
 * for are marked required; "Chi phí cho dự án" brings the project with it.
 */
export const DetailPanel = ({
  title,
  values,
  account,
  boxes,
  catalogs,
  onChange: change,
  onPartnerChange,
}: IDetailPanelProps) => {
  const { t } = useTranslation('journal');
  const id = useId();

  const getOptions = (box: 'department' | 'expenseItem' | 'fundSource'): ILookupOption[] => {
    if (box === 'fundSource') return catalogs.getFundSources(account?.code ?? '');
    return box === 'department' ? catalogs.departments : catalogs.expenseItems;
  };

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
            options={getOptions(box)}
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
        <Fragment key={box}>
          <Field>
            <FieldLabel
              className={cn(isAskedFor(box, account) && formStyles.required)}
              htmlFor={`${id}-${box}`}
            >
              {t(`entryForm.lines.${box}`)}
            </FieldLabel>
            {renderBox(box)}
          </Field>
          {box === 'expenseItem' && isProjectCost(values.expenseItem) ? (
            <ProjectFields onChange={change} projects={catalogs.projects} values={values} />
          ) : null}
        </Fragment>
      ))}
    </section>
  );
};
