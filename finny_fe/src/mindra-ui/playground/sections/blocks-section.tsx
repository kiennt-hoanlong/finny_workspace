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
import { IconButton, MenuGroup, MenuItem, MenuSeparator } from '../../components';
import {
  ArrowLeftIcon,
  BuildingIcon,
  HelpIcon,
  LockIcon,
  SettingsIcon,
  UsersIcon,
} from '../../icons';
import { SIDEBAR_SECTIONS } from '../sample-data';
import { DemoLog, useDemoLog } from './demo-log';
import { Section } from './section';
import styles from './sections.module.css';

import type { IAppHeaderNotification, TSidebarMode } from '../../blocks';

const noop = () => undefined;

interface IHeaderDemoProps {
  /** Writes the callback the header demo received to the App Header log. */
  onLog: (entry: string) => void;
}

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
const HeaderNotifications = ({ onLog }: IHeaderDemoProps) => {
  const [notifications, setNotifications] = useState(NOTIFICATIONS);
  const handleMarkAllRead = () => {
    setNotifications(notifications.map((item) => ({ ...item, isUnread: false })));
    onLog('Thông báo: đánh dấu đã đọc');
  };
  const handleNotificationClick = (id: string) => {
    const notification = notifications.find((item) => item.id === id);
    onLog(`Thông báo: ${notification?.title ?? id}`);
  };
  return (
    <AppHeaderNotifications
      {...NOTIFICATION_LABELS}
      label="Thông báo"
      notifications={notifications}
      onMarkAllRead={handleMarkAllRead}
      onNotificationClick={handleNotificationClick}
      onViewAll={() => onLog('Thông báo: xem tất cả')}
    />
  );
};

/** Figma "Entity Switcher" with "Menu / Đơn vị". */
const HeaderEntity = ({ onLog }: IHeaderDemoProps) => {
  const [entity, setEntity] = useState(ENTITIES[0] ?? '');
  const handleSelectEntity = (name: string) => {
    setEntity(name);
    onLog(`Đơn vị: ${name}`);
  };
  return (
    <AppHeaderEntity label="Chọn đơn vị" name={entity}>
      <MenuGroup label="Đơn vị kế toán">
        {ENTITIES.map((name) => (
          <MenuItem
            key={name}
            checked={name === entity}
            icon={<BuildingIcon />}
            onSelect={() => handleSelectEntity(name)}
            type="radio"
          >
            {name}
          </MenuItem>
        ))}
      </MenuGroup>
      <MenuSeparator />
      <MenuItem icon={<SettingsIcon />} onSelect={() => onLog('Quản lý đơn vị')}>
        Quản lý đơn vị
      </MenuItem>
    </AppHeaderEntity>
  );
};

/** Figma "Account Trigger" with "Menu / Tài khoản". */
const HeaderAccount = ({ onLog }: IHeaderDemoProps) => (
  <AppHeaderAvatar initials="TA" jobTitle="Kế toán trưởng" label="Tài khoản Trần An" name="Trần An">
    <MenuItem icon={<UsersIcon />} onSelect={() => onLog('Tài khoản: Hồ sơ cá nhân')}>
      Hồ sơ cá nhân
    </MenuItem>
    <MenuItem icon={<LockIcon />} onSelect={() => onLog('Tài khoản: Đổi mật khẩu')}>
      Đổi mật khẩu
    </MenuItem>
    <MenuItem icon={<SettingsIcon />} onSelect={() => onLog('Tài khoản: Cài đặt')}>
      Cài đặt
    </MenuItem>
    <MenuSeparator />
    <MenuItem icon={<ArrowLeftIcon />} onSelect={() => onLog('Tài khoản: Đăng xuất')}>
      Đăng xuất
    </MenuItem>
  </AppHeaderAvatar>
);

const HeaderActions = ({ onLog }: IHeaderDemoProps) => (
  <>
    <HeaderNotifications onLog={onLog} />
    <IconButton aria-label="Trợ giúp" variant="ghost">
      <HelpIcon />
    </IconButton>
    <IconButton aria-label="Cài đặt" variant="ghost">
      <SettingsIcon />
    </IconButton>
  </>
);

/**
 * Sample app frame (Figma "Thu, chi tiền"): sidebar the full height on the left, header, KPI
 * tiles and form footer on the right. The header menu button opens the drawer used on Mobile.
 */
export const BlocksSection = () => {
  const [mode, setMode] = useState<TSidebarMode>('expanded');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [headerLog, setHeaderLog] = useDemoLog();

  return (
    <Section title="Blocks">
      <div className={styles.appFrame}>
        <AppHeader
          account={<HeaderAccount onLog={setHeaderLog} />}
          actions={<HeaderActions onLog={setHeaderLog} />}
          brand="Finny"
          className={styles.appHeader}
          dataYear={<AppHeaderDataYear>Năm dữ liệu 2026</AppHeaderDataYear>}
          entity={<HeaderEntity onLog={setHeaderLog} />}
          menuLabel="Mở menu"
          onMenuClick={() => setIsDrawerOpen(true)}
          search={<AppHeaderSearch label="Tìm kiếm" onExpand={noop} />}
        />
        <Sidebar
          activeItemId="cash"
          aria-label="Phân hệ"
          className={styles.appSidebar}
          mode={mode}
          onQuickAdd={noop}
          onToggleMode={() => setMode(mode === 'expanded' ? 'collapsed' : 'expanded')}
          quickAddLabel="Thêm nhanh"
          sections={SIDEBAR_SECTIONS}
          toggleModeLabel={mode === 'expanded' ? 'Thu gọn menu' : 'Mở rộng menu'}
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
      <DemoLog entry={headerLog} label="Log App Header" />
      <div className={styles.demoRow}>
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
