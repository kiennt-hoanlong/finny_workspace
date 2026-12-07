import { useState } from 'react';

import {
  AppHeader,
  AppHeaderAvatar,
  AppHeaderDataYear,
  AppHeaderEntity,
  AppHeaderNotifications,
  AppHeaderSearch,
  FormFooter,
  KpiTile,
  Sidebar,
  SidebarDrawer,
} from '../../blocks';
import { Button, IconButton, MenuGroup, MenuItem, MenuSeparator } from '../../components';
import {
  ArrowLeftIcon,
  BuildingIcon,
  HelpIcon,
  LockIcon,
  SettingsIcon,
  UsersIcon,
} from '../../icons';
import { SIDEBAR_SECTIONS } from '../sample-data';
import { Section } from './section';
import styles from './sections.module.css';

import type { IAppHeaderNotification, TSidebarMode } from '../../blocks';

const noop = () => undefined;

const FOOTER_LABELS = {
  cancel: 'Huỷ',
  save: 'Cất',
  saveAndNew: 'Cất và thêm',
  saveAndNewMenu: 'Chọn cách cất',
};

const ENTITIES = ['CÔNG TY HOÀN LONG', 'CÔNG TY TNHH AN PHÁT', 'HỘ KD MINH CHÂU'];

const NOTIFICATIONS: IAppHeaderNotification[] = [
  {
    id: 'n1',
    title: 'Phiếu chi PC00125 chờ duyệt',
    description: 'Nguyễn Văn Bình gửi đề nghị duyệt 1.850.000 đ',
    time: '5 phút trước',
    isUnread: true,
  },
  {
    id: 'n2',
    title: 'Đã khoá sổ tháng 11/2026',
    description: 'Kỳ kế toán 11/2026 đã được khoá',
    time: '2 giờ trước',
    isUnread: true,
  },
  {
    id: 'n3',
    title: 'Tham số BHXH thay đổi từ 01/07/2027',
    description: 'Phiên bản 8,5 % chưa hiệu lực',
    time: 'Hôm qua',
  },
];

const NOTIFICATION_LABELS = {
  title: 'Thông báo',
  unreadLabel: 'Chưa đọc',
  emptyText: 'Không có thông báo mới',
  markAllReadLabel: 'Đánh dấu đã đọc',
  viewAllLabel: 'Xem tất cả thông báo',
};

/** Figma "Notification Trigger" with the sample notifications; marking them read clears the dot. */
const HeaderNotifications = () => {
  const [notifications, setNotifications] = useState(NOTIFICATIONS);
  return (
    <AppHeaderNotifications
      {...NOTIFICATION_LABELS}
      label="Thông báo"
      notifications={notifications}
      onNotificationClick={noop}
      onViewAll={noop}
      onMarkAllRead={() =>
        setNotifications(notifications.map((item) => ({ ...item, isUnread: false })))
      }
    />
  );
};

/** Figma "Entity Switcher" with "Menu / Đơn vị". */
const HeaderEntity = () => {
  const [entity, setEntity] = useState(ENTITIES[0] ?? '');
  return (
    <AppHeaderEntity label="Chọn đơn vị" name={entity}>
      <MenuGroup label="Đơn vị kế toán">
        {ENTITIES.map((name) => (
          <MenuItem
            key={name}
            checked={name === entity}
            icon={<BuildingIcon />}
            onSelect={() => setEntity(name)}
            type="radio"
          >
            {name}
          </MenuItem>
        ))}
      </MenuGroup>
      <MenuSeparator />
      <MenuItem icon={<SettingsIcon />} onSelect={noop}>
        Quản lý đơn vị
      </MenuItem>
    </AppHeaderEntity>
  );
};

/** Figma "Account Trigger" with "Menu / Tài khoản". */
const HeaderAccount = () => (
  <AppHeaderAvatar initials="TA" jobTitle="Kế toán trưởng" label="Tài khoản Trần An" name="Trần An">
    <MenuItem icon={<UsersIcon />} onSelect={noop}>
      Hồ sơ cá nhân
    </MenuItem>
    <MenuItem icon={<LockIcon />} onSelect={noop}>
      Đổi mật khẩu
    </MenuItem>
    <MenuItem icon={<SettingsIcon />} onSelect={noop}>
      Cài đặt
    </MenuItem>
    <MenuSeparator />
    <MenuItem icon={<ArrowLeftIcon />} onSelect={noop}>
      Đăng xuất
    </MenuItem>
  </AppHeaderAvatar>
);

const HeaderActions = () => (
  <>
    <HeaderNotifications />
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
          account={<HeaderAccount />}
          actions={<HeaderActions />}
          brand="Finny"
          className={styles.appHeader}
          dataYear={<AppHeaderDataYear>Năm dữ liệu 2026</AppHeaderDataYear>}
          entity={<HeaderEntity />}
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
        <AppHeaderNotifications
          {...NOTIFICATION_LABELS}
          label="Thông báo (không có thông báo)"
          notifications={[]}
          onMarkAllRead={noop}
          onViewAll={noop}
        />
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
