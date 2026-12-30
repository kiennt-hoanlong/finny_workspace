import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

/** "Không được trừ khi tính thuế", on a line whose cost is not deductible (UC 4.2, field 8). */
export const NotDeductibleTag = () => {
  const { t } = useTranslation('journal');
  return <Badge variant="warning">{t('entryForm.lines.notDeductible')}</Badge>;
};
