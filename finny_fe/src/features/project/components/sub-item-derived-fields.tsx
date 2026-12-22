import { useTranslation } from 'react-i18next';

import { ReadOnlyField } from './read-only-field';

import type { IProjectCostItem, IProjectCostType } from '@finny/shared';

interface ISubItemDerivedFieldsProps {
  projectCost: IProjectCostItem | undefined;
  /** The cost type chosen; none yet leaves its fields empty. */
  costType: IProjectCostType | undefined;
}

/**
 * Bảng 4.15b dòng 6, 7 (QT-39 d): nature and suggested account from "Chi phí cho dự án"; required
 * documents and the deductible mark from the cost type, empty until one is chosen. A cost that is
 * not deductible says why and has no required document (QT-41 b).
 */
export const SubItemDerivedFields = ({ projectCost, costType }: ISubItemDerivedFieldsProps) => {
  const { t } = useTranslation('project');
  const { t: tExpense } = useTranslation('expenseItem');
  const account = projectCost?.suggestedAccount;
  const isDeductible = costType?.isDeductible === true;
  const reason = costType?.deductionCondition;
  const notDeductible = reason ? t('format.notDeductible', { reason }) : t('label.notDeductible');
  const deductibleText = isDeductible ? t('label.deductible') : notDeductible;

  return (
    <>
      <ReadOnlyField
        id="sub-item-nature"
        label={t('field.nature')}
        value={projectCost ? tExpense(`nature.${projectCost.nature}`) : ''}
      />
      <ReadOnlyField
        id="sub-item-account"
        label={t('field.account')}
        value={account ? t('format.account', { code: account.code, name: account.name }) : ''}
      />
      <ReadOnlyField
        id="sub-item-documents"
        label={t('field.documents')}
        value={isDeductible ? costType.requiredDocuments.join(', ') : ''}
      />
      <ReadOnlyField
        id="sub-item-deductible"
        label={t('field.deductible')}
        value={costType ? deductibleText : ''}
      />
    </>
  );
};
