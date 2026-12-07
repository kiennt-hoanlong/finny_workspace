import { useState } from 'react';

import {
  Badge,
  BADGE_VARIANTS,
  Button,
  BUTTON_SIZES,
  BUTTON_VARIANTS,
  Callout,
  CALLOUT_TONES,
  Checkbox,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  ICON_BUTTON_SIZES,
  ICON_BUTTON_VARIANTS,
  IconButton,
  SplitButton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../components';
import { PlusIcon, PrinterIcon, RefreshIcon } from '../../icons';
import styles from './sections.module.css';

import type { TTabsVariant } from '../../components';

export const ButtonDemo = () => (
  <div className={styles.demoGrid}>
    {BUTTON_VARIANTS.map((variant) => (
      <div key={variant} className={styles.demoRow}>
        {BUTTON_SIZES.map((size) => (
          <Button key={size} size={size} variant={variant}>
            <PlusIcon />
            Button {variant} {size}
          </Button>
        ))}
      </div>
    ))}
    <div className={styles.demoRow}>
      <Button disabled>Disabled</Button>
      {ICON_BUTTON_VARIANTS.flatMap((variant) =>
        ICON_BUTTON_SIZES.map((size) => (
          <IconButton key={`${variant}-${size}`} aria-label="Làm mới" size={size} variant={variant}>
            <RefreshIcon />
          </IconButton>
        )),
      )}
      <SplitButton menuLabel="Chọn loại phiếu chi">
        <PlusIcon />
        Chi tiền
      </SplitButton>
      <SplitButton menuLabel="Chọn loại phiếu thu" variant="outline">
        <PlusIcon />
        Thu tiền
      </SplitButton>
    </div>
  </div>
);

export const ChoiceDemo = () => (
  <div className={styles.demoRow}>
    <span className={styles.demoLabel}>
      <Checkbox id="demo-checkbox-off" />
      <label htmlFor="demo-checkbox-off">Unchecked</label>
    </span>
    <span className={styles.demoLabel}>
      <Checkbox defaultChecked id="demo-checkbox-on" />
      <label htmlFor="demo-checkbox-on">Checked</label>
    </span>
    <span className={styles.demoLabel}>
      <Checkbox indeterminate id="demo-checkbox-mixed" />
      <label htmlFor="demo-checkbox-mixed">Indeterminate</label>
    </span>
    <span className={styles.demoLabel}>
      <Switch id="demo-switch-off" />
      <label htmlFor="demo-switch-off">Off</label>
    </span>
    <span className={styles.demoLabel}>
      <Switch defaultChecked id="demo-switch-on" />
      <label htmlFor="demo-switch-on">On</label>
    </span>
    {BADGE_VARIANTS.map((variant) => (
      <Badge key={variant} variant={variant}>
        {variant}
      </Badge>
    ))}
  </div>
);

const TabsDemo = ({ variant }: { variant: TTabsVariant }) => (
  <Tabs defaultValue="entries">
    <TabsList aria-label={`Tabs ${variant}`} variant={variant}>
      <TabsTrigger value="entries">Hạch toán</TabsTrigger>
      <TabsTrigger value="tax">Thuế</TabsTrigger>
      <TabsTrigger value="files">Đính kèm</TabsTrigger>
    </TabsList>
    <TabsContent value="entries">Dòng hạch toán</TabsContent>
    <TabsContent value="tax">Thông tin thuế</TabsContent>
    <TabsContent value="files">Tệp đính kèm</TabsContent>
  </Tabs>
);

export const NavigationDemo = () => (
  <div className={styles.demoGrid}>
    <TabsDemo variant="block" />
    <TabsDemo variant="line" />
    <div className={styles.demoRow}>
      <IconButton tooltip="Làm mới danh sách" variant="outline">
        <RefreshIcon />
      </IconButton>
      <IconButton tooltip="In chứng từ" variant="ghost">
        <PrinterIcon />
      </IconButton>
      <IconButton tooltip="Thêm dòng">
        <PlusIcon />
      </IconButton>
    </div>
  </div>
);

export const FeedbackDemo = () => {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  return (
    <div className={styles.demoGrid}>
      {CALLOUT_TONES.map((tone) => (
        <Callout key={tone} title={`Callout ${tone}`} tone={tone}>
          Nội dung giải thích ngắn.
        </Callout>
      ))}
      <div className={styles.demoRow}>
        <Button onClick={() => setIsDialogOpen(true)} variant="outline">
          Mở dialog
        </Button>
      </div>
      <Dialog onOpenChange={setIsDialogOpen} open={isDialogOpen}>
        <DialogHeader>
          <DialogTitle>Xoá chứng từ?</DialogTitle>
          <DialogDescription>Chứng từ đã xoá không khôi phục được.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button onClick={() => setIsDialogOpen(false)} variant="outline">
            Huỷ
          </Button>
          <Button onClick={() => setIsDialogOpen(false)} variant="destructive">
            Xoá
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
};
