import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import { isHeadWithoutManagerRole } from '../format';

import type { IDepartmentFormOptions } from '@finny/shared';

/**
 * Note 3e (Figma 739:97574): the chosen head does not hold the Manager role here. It does not
 * stop the save. Both department dialogs show it as soon as such a head is chosen.
 */
export const HeadNotManagerNote = ({
  options,
  headEmployeeId,
}: {
  options: IDepartmentFormOptions;
  headEmployeeId: string;
}) => {
  const { t } = useTranslation('department');

  return isHeadWithoutManagerRole(options, headEmployeeId) ? (
    <Callout title={t('form.headNotManager')} tone="warning">
      {t('form.headNotManagerDetail')}
    </Callout>
  ) : null;
};
