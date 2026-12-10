import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import {
  formatCompanySettingCompany,
  formatCompanySettingValue,
  PARTNER_COMPANY_SETTING_COLUMNS,
} from '../company-setting-format';
import styles from './partner-company-setting-card.module.css';

import type { IPartnerCompanySetting } from '@finny/shared';

interface IPartnerCompanySettingItemProps {
  setting: IPartnerCompanySetting;
  /** Only for a row the user may edit (QT-19 b). */
  onEdit?: (setting: IPartnerCompanySetting) => void;
}

/** One company: its name and "Sửa", then each value under the title of its column. */
const PartnerCompanySettingItem = ({ setting, onEdit }: IPartnerCompanySettingItemProps) => {
  const { t } = useTranslation('partner');

  return (
    <li className={styles.item}>
      <div className={styles.itemHeader}>
        <p className={cn(styles.title, 'mindra-text-sm-medium')}>
          {formatCompanySettingCompany(setting, t)}
        </p>
        {onEdit ? (
          <Button
            aria-label={t('companySetting.editOf', { company: setting.company.name })}
            onClick={() => onEdit(setting)}
            size="sm"
            variant="outline"
          >
            {t('companySetting.edit')}
          </Button>
        ) : null}
      </div>
      <dl className={cn(styles.values, 'mindra-text-xs-regular')}>
        {PARTNER_COMPANY_SETTING_COLUMNS.map(({ field, labelKey }) => (
          <div key={field} className={styles.value}>
            <dt>{t(labelKey)}</dt>
            <dd>{formatCompanySettingValue(setting.applied, field, t)}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
};

interface IPartnerCompanySettingItemsProps {
  settings: IPartnerCompanySetting[];
  /** Left out when the user may edit no row here: no "Sửa". */
  onEdit?: (setting: IPartnerCompanySetting) => void;
}

/**
 * The rows of "Thiết lập theo pháp nhân" on a phone, one item per company instead of a grid row.
 * Design 4.7 draws the phone only behind the dialog: a draft.
 */
export const PartnerCompanySettingItems = ({
  settings,
  onEdit,
}: IPartnerCompanySettingItemsProps) => (
  <ul className={styles.list}>
    {settings.map((setting) => (
      <PartnerCompanySettingItem
        key={setting.company.id}
        onEdit={setting.canUpdate ? onEdit : undefined}
        setting={setting}
      />
    ))}
  </ul>
);
