import { EEmployeeWarning } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Callout, formatIsoAsVnDate } from '@mindra-ui';

import { readResignationReminders } from '../format';
import styles from './employee.module.css';

import type { IWarningAsked } from '../types';

interface IResignationWarningProps {
  warning: IWarningAsked;
}

/** What "Ghi nhận nghỉ việc" asks: N1c, the reminders of step 2 a line each, or step 3. */
export const ResignationWarning = ({ warning }: IResignationWarningProps) => {
  const { t } = useTranslation('employee');

  const composeLines = (): string[] => {
    const [first = '', second = '', third] = warning.mentions;
    if (warning.code === EEmployeeWarning.ResignationDateFar) {
      return [t('warning.RESIGNATION_DATE_FAR', { date: formatIsoAsVnDate(first) })];
    }
    if (warning.code === EEmployeeWarning.ResignationReminders) {
      return readResignationReminders(warning).map(({ code, mentions }) =>
        t(`reminder.${code}`, { mention: mentions.join(', ') }),
      );
    }
    const day = formatIsoAsVnDate(second);
    return [
      third
        ? t('warning.RESIGNATION_TAKES_EFFECT', { code: first, day, name: third })
        : t('warning.RESIGNATION_TAKES_EFFECT_UNLINKED', { code: first, day }),
    ];
  };

  return (
    <Callout
      tone="warning"
      title={composeLines().map((line) => (
        <span key={line} className={styles.warningLine}>
          {line}
        </span>
      ))}
    />
  );
};
