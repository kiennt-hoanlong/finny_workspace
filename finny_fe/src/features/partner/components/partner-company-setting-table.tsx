import { useTranslation } from 'react-i18next';

import {
  Button,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import {
  formatCompanySettingCompany,
  formatCompanySettingValue,
  PARTNER_COMPANY_SETTING_COLUMNS,
} from '../company-setting-format';
import styles from './partner-company-setting-card.module.css';

import type { IPartnerCompanySetting } from '@finny/shared';

interface IPartnerCompanySettingTableProps {
  settings: IPartnerCompanySetting[];
  /** The company of the row the dialog edits: the row stays marked behind it. */
  editingId?: string;
  /** Left out when the user may edit no row here: no "Sửa", and no column for it. */
  onEdit?: (setting: IPartnerCompanySetting) => void;
}

interface IPartnerCompanySettingRowProps {
  setting: IPartnerCompanySetting;
  isEditing: boolean;
  /** Some row of the table has "Sửa": every row keeps a cell for it. */
  hasActions: boolean;
  /** Only for a row the user may edit (QT-19 b). */
  onEdit?: (setting: IPartnerCompanySetting) => void;
}

const PartnerCompanySettingRow = ({
  setting,
  isEditing,
  hasActions,
  onEdit,
}: IPartnerCompanySettingRowProps) => {
  const { t } = useTranslation('partner');
  const company = formatCompanySettingCompany(setting, t);

  return (
    <GridRow className={cn(isEditing && styles.editing)}>
      <GridCell title={company}>{company}</GridCell>
      {PARTNER_COMPANY_SETTING_COLUMNS.map(({ field, isNumber }) => (
        <GridCell key={field} type={isNumber ? 'number' : 'text'}>
          {formatCompanySettingValue(setting.applied, field, t)}
        </GridCell>
      ))}
      {hasActions ? (
        <GridCell type="actions">
          {onEdit ? (
            <Button
              aria-label={t('companySetting.editOf', { company: setting.company.name })}
              className={styles.edit}
              onClick={() => onEdit(setting)}
              size="sm"
              variant="link"
            >
              {t('companySetting.edit')}
            </Button>
          ) : null}
        </GridCell>
      ) : null}
    </GridRow>
  );
};

/**
 * The rows of "Thiết lập theo pháp nhân" from a tablet up (design 4.7): the company, then what
 * applies to the partner there, and "Sửa" on a row whose company lets the user edit it. A row
 * that saved nothing shows the defaults, its company marked "mặc định".
 */
export const PartnerCompanySettingTable = ({
  settings,
  editingId,
  onEdit,
}: IPartnerCompanySettingTableProps) => {
  const { t } = useTranslation('partner');
  const getOnEdit = (setting: IPartnerCompanySetting) => (setting.canUpdate ? onEdit : undefined);
  const hasActions = settings.some((setting) => getOnEdit(setting) !== undefined);

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('companySetting.column.company')}</GridHeaderCell>
          {PARTNER_COMPANY_SETTING_COLUMNS.map(({ field, labelKey, isNumber }) => (
            <GridHeaderCell
              key={field}
              className={styles[field]}
              type={isNumber ? 'number' : 'text'}
            >
              {t(labelKey)}
            </GridHeaderCell>
          ))}
          {hasActions ? (
            <GridHeaderCell
              aria-label={t('companySetting.column.actions')}
              className={styles.actions}
            />
          ) : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {settings.map((setting) => (
          <PartnerCompanySettingRow
            key={setting.company.id}
            hasActions={hasActions}
            isEditing={setting.company.id === editingId}
            onEdit={getOnEdit(setting)}
            setting={setting}
          />
        ))}
      </GridBody>
    </DataGrid>
  );
};
