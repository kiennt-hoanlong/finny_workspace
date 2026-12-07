import { useState } from 'react';

import {
  AppHeader,
  AppHeaderAvatar,
  AppHeaderDataYear,
  AppHeaderEntity,
  AppHeaderSearch,
  FormFooter,
  KpiTile,
  Sidebar,
  SidebarDrawer,
} from '../../blocks';
import { Button, IconButton, MenuItem } from '../../components';
import { BellIcon, HelpIcon, SettingsIcon } from '../../icons';
import { SIDEBAR_SECTIONS } from '../sample-data';
import { Section } from './section';
import styles from './sections.module.css';

import type { TSidebarMode } from '../../blocks';

const noop = () => undefined;

const FOOTER_LABELS = {
  cancel: 'Huỷ',
  save: 'Cất',
  saveAndNew: 'Cất và thêm',
  saveAndNewMenu: 'Chọn cách cất',
};

const HeaderActions = () => (
  <>
    <IconButton aria-label="Thông báo" variant="ghost">
      <BellIcon />
    </IconButton>
    <IconButton aria-label="Trợ giúp" variant="ghost">
      <HelpIcon />
    </IconButton>
    <IconButton aria-label="Cài đặt" variant="ghost">
      <SettingsIcon />
    </IconButton>
  </>
);

/** Sample app frame (Figma "Thu, chi tiền"): header, sidebar, KPI tiles, form footer. */
export const BlocksSection = () => {
  const [mode, setMode] = useState<TSidebarMode>('expanded');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  return (
    <Section title="Blocks">
      <div className={styles.appFrame}>
        <AppHeader
          account={<AppHeaderAvatar initials="NB" label="Tài khoản Nguyễn Bình" />}
          actions={<HeaderActions />}
          brand="Finny"
          className={styles.appHeader}
          dataYear={<AppHeaderDataYear>Năm dữ liệu 2026</AppHeaderDataYear>}
          entity={<AppHeaderEntity label="Chọn pháp nhân" name="Công ty TNHH Hoàn Long" />}
          menuLabel={mode === 'expanded' ? 'Thu gọn menu' : 'Mở rộng menu'}
          onMenuClick={() => setMode(mode === 'expanded' ? 'collapsed' : 'expanded')}
          search={<AppHeaderSearch label="Tìm kiếm" onExpand={noop} />}
        />
        <Sidebar
          activeItemId="cash"
          aria-label="Phân hệ"
          mode={mode}
          onQuickAdd={noop}
          quickAddLabel="Thêm nhanh"
          sections={SIDEBAR_SECTIONS}
        />
        <main className={styles.appMain}>
          <h2 className="mindra-heading-h3">Thu, chi tiền</h2>
          <div className={styles.kpiRow}>
            <KpiTile label="Tổng thu đầu năm đến hiện tại" tone="income" value="125.000.000" />
            <KpiTile label="Tổng chi đầu năm đến hiện tại" tone="expense" value="82.450.000" />
            <KpiTile label="Tổng tồn quỹ hiện tại" tone="balance" value="42.550.000" />
          </div>
          <div className={styles.appContent}>Nội dung trang</div>
          <FormFooter
            labels={FOOTER_LABELS}
            onCancel={noop}
            onSave={noop}
            onSaveAndNew={noop}
            saveAndNewMenu={
              <>
                <MenuItem onSelect={noop}>Cất và in</MenuItem>
                <MenuItem onSelect={noop}>Cất và đóng</MenuItem>
              </>
            }
          />
        </main>
      </div>
      <div className={styles.demoRow}>
        <Button onClick={() => setIsDrawerOpen(true)} variant="outline">
          Mở menu dạng ngăn kéo (Mobile)
        </Button>
      </div>
      <SidebarDrawer label="Menu" onOpenChange={setIsDrawerOpen} open={isDrawerOpen}>
        <Sidebar
          activeItemId="cash"
          aria-label="Phân hệ (Mobile)"
          mode="expanded"
          onQuickAdd={noop}
          quickAddLabel="Thêm nhanh"
          sections={SIDEBAR_SECTIONS}
        />
      </SidebarDrawer>
    </Section>
  );
};
