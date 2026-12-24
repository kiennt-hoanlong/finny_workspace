import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { Badge, cn, Tabs, TabsContent, TabsList, TabsTrigger } from '@mindra-ui';

import { EPolicyTab } from '../config';
import { useAccountingPolicyParams } from '../hooks';
import { useLeaveQuestion } from '../use-leave-question';
import styles from './accounting-policy.module.css';
import { PolicyTab } from './policy-tab';
import { RegulationTab } from './regulation-tab';

import type { ReactNode } from 'react';

import type { TPolicyTab } from '../config';

export interface IAccountingPolicyScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

const isPolicyTab = (value: string): value is TPolicyTab =>
  Object.values<string>(EPolicyTab).includes(value);

/**
 * "Chính sách kế toán" (Figma 383:927): "Quy chế hạch toán" and "Lựa chọn chính sách" of the
 * working company. The tab stays in the URL, so a save keeps the tab it was made in (QT-93 b).
 */
export const AccountingPolicyScreen = ({ loading, renderError }: IAccountingPolicyScreenProps) => {
  const { t } = useTranslation('accountingPolicy');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const [{ tab }, setParams] = useAccountingPolicyParams();
  const leaving = useLeaveQuestion();
  const handleTab = (value: string): void => {
    if (isPolicyTab(value)) {
      leaving.ask(() => setParams({ tab: value }));
    }
  };

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        {company ? <Badge variant="secondary">{company}</Badge> : null}
      </header>
      <Tabs defaultValue={EPolicyTab.Regulations} onValueChange={handleTab} value={tab}>
        <TabsList variant="line">
          <TabsTrigger value={EPolicyTab.Regulations}>{t('tab.regulations')}</TabsTrigger>
          <TabsTrigger value={EPolicyTab.Choices}>{t('tab.choices')}</TabsTrigger>
        </TabsList>
        <TabsContent value={EPolicyTab.Regulations}>
          <RegulationTab company={company} loading={loading} renderError={renderError} />
        </TabsContent>
        <TabsContent value={EPolicyTab.Choices}>
          <PolicyTab company={company} loading={loading} renderError={renderError} />
        </TabsContent>
      </Tabs>
      <LeaveFormQuestion {...leaving.question} />
    </div>
  );
};
