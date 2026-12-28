import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Tooltip,
} from '@mindra-ui';

import { formatSettingValue } from '../format';
import styles from './accounting-policy.module.css';

import type { IControlSetting } from '@finny/shared';

interface IControlSettingTableProps {
  rows: IControlSetting[];
  /** Bảng 4.7d has a new value and a status; Bảng 4.7e has neither. */
  isParameter: boolean;
  /** Shows "Sửa" off: a CEO option for someone who is no CEO (2a). */
  isEditOff?: boolean;
  /** `null`: no "Sửa" at all (Tham số 4a; an inactive company, FIN-01 QT-16.2 a). */
  onEdit: ((setting: IControlSetting) => void) | null;
  /** `null`: no "Rút đề nghị", as at an inactive company (QT-83 c2). */
  onWithdraw?: ((setting: IControlSetting) => void) | null;
}

/** One group of Bảng 4.7d or 4.7e: name, owner, value in force, and for a parameter its request. */
export const ControlSettingTable = ({
  rows,
  isParameter,
  isEditOff = false,
  onEdit,
  onWithdraw = null,
}: IControlSettingTableProps) => {
  const { t } = useTranslation('accountingPolicy');
  const owner = isParameter ? t('setting.owner.chiefAccountant') : t('setting.owner.ceo');
  const renderAction = (setting: IControlSetting) => {
    if (setting.pending) {
      const tooltip = t('setting.pendingTooltip', {
        value: formatSettingValue(setting.key, setting.pending.value, t),
      });
      return (
        <div className={styles.actions}>
          {onEdit ? (
            <Tooltip content={tooltip}>
              <Button disabled size="sm" variant="ghost">
                {t('action.edit')}
              </Button>
            </Tooltip>
          ) : null}
          {setting.pending.canWithdraw && onWithdraw ? (
            <Button onClick={() => onWithdraw(setting)} size="sm" variant="ghost">
              {t('setting.withdraw')}
            </Button>
          ) : null}
        </div>
      );
    }
    if (!onEdit) return null;
    return (
      <Button disabled={isEditOff} onClick={() => onEdit(setting)} size="sm" variant="ghost">
        {t('action.edit')}
      </Button>
    );
  };

  return (
    <DataGrid className={styles.tableScroll}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>
            {isParameter ? t('setting.column.name') : t('setting.column.option')}
          </GridHeaderCell>
          <GridHeaderCell>{t('setting.column.owner')}</GridHeaderCell>
          <GridHeaderCell>{t('setting.column.value')}</GridHeaderCell>
          {isParameter ? <GridHeaderCell>{t('setting.column.pending')}</GridHeaderCell> : null}
          {isParameter ? <GridHeaderCell>{t('setting.column.status')}</GridHeaderCell> : null}
          <GridHeaderCell />
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((setting) => (
          <GridRow key={setting.key}>
            <GridCell>{t(`setting.name.${setting.key}`)}</GridCell>
            <GridCell>{owner}</GridCell>
            <GridCell>{formatSettingValue(setting.key, setting.value, t)}</GridCell>
            {isParameter ? (
              <GridCell>
                {setting.pending ? formatSettingValue(setting.key, setting.pending.value, t) : ''}
              </GridCell>
            ) : null}
            {isParameter ? (
              <GridCell>
                <Badge variant={setting.pending ? 'warning' : 'success'}>
                  {setting.pending ? t('setting.status.pending') : t('setting.status.active')}
                </Badge>
              </GridCell>
            ) : null}
            <GridCell>{renderAction(setting)}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
