import { useTranslation } from 'react-i18next';

import {
  formatVnNumber,
  Select,
  SelectOption,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@mindra-ui';

import { PARTNER_IMPORT_TABS, partnerImportSearchParams } from '../import-search-params';
import { usePartnerImportCreation } from '../use-partner-import-creation';
import { usePartnerImportTab } from '../use-partner-import-tab';
import { usePartnerImportUpload } from '../use-partner-import-upload';
import { useFailedPartnerImport } from '../use-partner-import-watch';
import { PartnerImportFailedCallout } from './partner-import-failed-callout';
import { PartnerImportPendingTab } from './partner-import-pending-tab';
import { PartnerImportRunsTab } from './partner-import-runs-tab';
import styles from './partner-import-tabs.module.css';

import type { TPartnerImportTab } from '../import-search-params';
import type { IPartnerListSlots } from '../types';

/**
 * "Lượt nhập" and "Dòng chờ chọn" of design 4.6: line tabs from a tablet up, a select on a phone.
 * Only the tab shown loads its data. The file chosen or being uploaded, and the imports while one runs, are
 * held here, above them; so is the newest import when it had failed (UC 4.6 3a), told once.
 */
export const PartnerImportTabs = (slots: IPartnerListSlots) => {
  const { t } = useTranslation('partner');
  const { tab, setTab, pendingCount } = usePartnerImportTab();
  const upload = usePartnerImportUpload(usePartnerImportCreation());
  const failedRun = useFailedPartnerImport();
  // "Dòng chờ chọn · 0" once the last row is decided (P0-T13-S3); no number while it loads.
  const getLabel = (value: TPartnerImportTab): string =>
    value === 'pending' && pendingCount !== undefined
      ? t('import.tabs.pendingCount', { total: formatVnNumber(pendingCount, 0) })
      : t(`import.tabs.${value}`);
  const handleChange = (value: string) => {
    setTab(partnerImportSearchParams.tab.parse(value) ?? 'runs');
  };

  return (
    <>
      {failedRun ? <PartnerImportFailedCallout run={failedRun} /> : null}
      <Tabs defaultValue="runs" onValueChange={handleChange} value={tab}>
        <TabsList aria-label={t('import.tabs.label')} className={styles.list} variant="line">
          {PARTNER_IMPORT_TABS.map((value) => (
            <TabsTrigger key={value} value={value}>
              {getLabel(value)}
            </TabsTrigger>
          ))}
        </TabsList>
        <Select
          aria-label={t('import.tabs.label')}
          className={styles.select}
          onChange={(event) => handleChange(event.target.value)}
          value={tab}
        >
          {PARTNER_IMPORT_TABS.map((value) => (
            <SelectOption key={value} value={value}>
              {getLabel(value)}
            </SelectOption>
          ))}
        </Select>
        <TabsContent className={styles.panel} value="runs">
          {tab === 'runs' ? <PartnerImportRunsTab {...slots} upload={upload} /> : null}
        </TabsContent>
        <TabsContent className={styles.panel} value="pending">
          {tab === 'pending' ? <PartnerImportPendingTab {...slots} /> : null}
        </TabsContent>
      </Tabs>
    </>
  );
};
