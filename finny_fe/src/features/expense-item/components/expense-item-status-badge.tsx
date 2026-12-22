import { EExpenseItemStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

const VARIANTS = {
  [EExpenseItemStatus.Active]: 'success',
  [EExpenseItemStatus.NotActivated]: 'warning',
  [EExpenseItemStatus.Inactive]: 'secondary',
} as const;

/** The status of an item, in the colour Figma gives it on the tree and on its page. */
export const ExpenseItemStatusBadge = ({ status }: { status: EExpenseItemStatus }) => {
  const { t } = useTranslation('expenseItem');
  return <Badge variant={VARIANTS[status]}>{t(`status.${status}`)}</Badge>;
};
