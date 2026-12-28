import { EExpenseItemMissing } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge, Button, Card, cn } from '@mindra-ui';

import { needsRequiredDocument } from '../expense-item-view';
import styles from './expense-item.module.css';

import type { IExpenseItem } from '@finny/shared';
import type { ReactNode } from 'react';

interface IPanelProps {
  title: string;
  /** Small text at the end of the header. */
  aside?: string;
  children: ReactNode;
}

/** A card of the page: its title over a line, then its content (Figma 673:155384). */
const Panel = ({ title, aside, children }: IPanelProps) => (
  <Card className={styles.panel}>
    <div className={styles.panelHeader}>
      <h2 className={cn(styles.panelTitle, 'mindra-text-base-semibold')}>{title}</h2>
      {aside ? <span className={cn(styles.hint, 'mindra-text-xs-regular')}>{aside}</span> : null}
    </div>
    {children}
  </Card>
);

/** The fields of the item (Figma 673:155243, "Thông tin hạng mục"). */
export const ExpenseItemInfoPanel = ({
  item,
  parentLabel,
}: {
  item: IExpenseItem;
  parentLabel: string;
}) => {
  const { t } = useTranslation('expenseItem');
  const none = t('detail.none');
  const facts = [
    { label: t('field.parent'), value: parentLabel || none },
    { label: t('field.level'), value: item.level },
    { label: t('field.nature'), value: t(`nature.${item.nature}`) },
    ...(item.costElement
      ? [{ label: t('field.costElement'), value: t(`costElement.${item.costElement}`) }]
      : []),
    { label: t('field.account'), value: item.suggestedAccount?.code ?? none },
    { label: t('field.isDeductible'), value: item.isDeductible ? t('yes') : t('no') },
  ];
  const longFacts = [
    { label: t('field.legalBasis'), value: item.legalBasis ?? none },
    {
      label: item.isDeductible ? t('field.deductionCondition') : t('field.nonDeductibleReason'),
      value: item.deductionCondition ?? none,
    },
  ];

  return (
    <Panel title={t('detail.info')}>
      <dl className={cn(styles.facts, 'mindra-text-sm-regular')}>
        {facts.map(({ label, value }) => (
          <div key={label} className={styles.fact}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        {longFacts.map(({ label, value }) => (
          <div key={label} className={styles.longFact}>
            <dt className="mindra-text-xs-regular">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
};

/**
 * "Điều kiện kích hoạt" (4.9 bước 2): each of the three, present or missing; two when not
 * deductible.
 */
export const ExpenseItemConditionsPanel = ({ item }: { item: IExpenseItem }) => {
  const { t } = useTranslation('expenseItem');
  const rows = [
    { key: EExpenseItemMissing.LegalBasis, label: t('field.legalBasis') },
    ...(item.isDeductible
      ? [
          { key: EExpenseItemMissing.DeductionCondition, label: t('field.deductionCondition') },
          { key: EExpenseItemMissing.RequiredDocument, label: t('detail.atLeastOne') },
        ]
      : [{ key: EExpenseItemMissing.NonDeductibleReason, label: t('field.nonDeductibleReason') }]),
  ];

  return (
    <Panel title={t('detail.conditions')}>
      {item.level === 1 ? (
        <p className={cn(styles.panelBody, styles.hint, 'mindra-text-sm-regular')}>
          {t('detail.groupConditions')}
        </p>
      ) : (
        <ul className={cn(styles.conditions, 'mindra-text-sm-regular')}>
          {rows.map(({ key, label }) => {
            const isMissing = item.missing.includes(key);
            return (
              <li key={key} className={styles.condition}>
                {label}
                <Badge variant={isMissing ? 'destructive' : 'success'}>
                  {isMissing ? t('detail.missingIt') : t('detail.hasIt')}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
};

interface IExpenseItemDocumentsPanelProps {
  item: IExpenseItem;
  canAdd: boolean;
  onAdd: () => void;
}

/** "Hồ sơ" (Bảng 4.8b), in display order; with none, "Thêm hồ sơ" for whoever may edit. */
export const ExpenseItemDocumentsPanel = ({
  item,
  canAdd,
  onAdd,
}: IExpenseItemDocumentsPanelProps) => {
  const { t } = useTranslation('expenseItem');

  return (
    <Panel
      aside={t('detail.documentCount', { count: item.documents.length })}
      title={t('detail.documents')}
    >
      {item.documents.length === 0 ? (
        <div className={cn(styles.panelBody, styles.noDocuments)}>
          <p className={cn(styles.hint, 'mindra-text-sm-regular')}>
            {t('detail.noDocuments')}
            {needsRequiredDocument(item) ? ` ${t('detail.documentNeeded')}` : null}
          </p>
          {canAdd ? (
            <Button onClick={onAdd} size="sm" variant="outline">
              {t('action.addFirstDocument')}
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className={cn(styles.conditions, 'mindra-text-sm-regular')}>
          {item.documents.map((document) => (
            <li key={document.name} className={styles.condition}>
              {document.name}
              <span className={styles.hint}>
                {document.isRequired && document.requiredAt
                  ? `${t('field.documentRequired')} · ${t(`requiredAt.${document.requiredAt}`)}`
                  : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
};
