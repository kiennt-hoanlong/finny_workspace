import { useState } from 'react';

import { Button, Menu, MenuGroup, MenuItem, MenuSeparator, SplitButton } from '../../components';
import {
  ChevronDownIcon,
  CopyIcon,
  FileTextIcon,
  PencilIcon,
  PlusIcon,
  PrinterIcon,
  TrashIcon,
  UploadIcon,
} from '../../icons';
import { DemoLog, useDemoLog } from './demo-log';
import styles from './sections.module.css';

/** Figma "Menu / Tạo chứng từ". */
const CreateVoucherMenu = ({ onSelect }: { onSelect: (item: string) => void }) => (
  <>
    <MenuItem icon={<FileTextIcon />} onSelect={() => onSelect('Lập từ hoá đơn')}>
      Lập từ hoá đơn
    </MenuItem>
    <MenuItem icon={<CopyIcon />} onSelect={() => onSelect('Sao chép chứng từ')}>
      Sao chép chứng từ
    </MenuItem>
    <MenuSeparator />
    <MenuItem icon={<UploadIcon />} onSelect={() => onSelect('Nhập khẩu từ Excel')}>
      Nhập khẩu từ Excel
    </MenuItem>
  </>
);

const COLUMNS = ['Số chứng từ', 'Diễn giải', 'Số tiền'] as const;

/** Every kind of menu item: icon, check, disabled, destructive, label, separator. */
const ItemKindsMenu = ({ onSelect }: { onSelect: (item: string) => void }) => {
  const [shown, setShown] = useState<string[]>(['Số chứng từ', 'Số tiền']);
  return (
    <Menu
      trigger={
        <Button variant="outline">
          Mọi loại mục
          <ChevronDownIcon />
        </Button>
      }
    >
      <MenuItem icon={<PencilIcon />} onSelect={() => onSelect('Sửa')}>
        Sửa
      </MenuItem>
      <MenuItem disabled icon={<FileTextIcon />} onSelect={() => onSelect('Ghi sổ')}>
        Ghi sổ (khoá)
      </MenuItem>
      <MenuItem icon={<CopyIcon />} onSelect={() => onSelect('Sao chép')}>
        Sao chép
      </MenuItem>
      <MenuItem icon={<PrinterIcon />} onSelect={() => onSelect('In')}>
        In
      </MenuItem>
      <MenuSeparator />
      <MenuGroup label="Cột hiển thị">
        {COLUMNS.map((column) => (
          <MenuItem
            key={column}
            checked={shown.includes(column)}
            type="checkbox"
            onSelect={() => {
              setShown(
                shown.includes(column)
                  ? shown.filter((item) => item !== column)
                  : [...shown, column],
              );
              onSelect(`Cột ${column}`);
            }}
          >
            {column}
          </MenuItem>
        ))}
      </MenuGroup>
      <MenuSeparator />
      <MenuItem icon={<TrashIcon />} onSelect={() => onSelect('Xoá')} variant="destructive">
        Xoá
      </MenuItem>
    </Menu>
  );
};

/** Split Button (Down, Up, Outline, disabled) and a menu with every kind of item. */
export const MenuDemo = () => {
  const [entry, log] = useDemoLog();
  return (
    <div aria-label="Menu demo" className={styles.demoGrid} role="group">
      <div className={styles.demoRow}>
        <SplitButton
          menu={<CreateVoucherMenu onSelect={log} />}
          menuLabel="Tạo chứng từ khác"
          onClick={() => log('Chi tiền')}
        >
          <PlusIcon />
          Chi tiền
        </SplitButton>
        <SplitButton
          menu={<CreateVoucherMenu onSelect={log} />}
          menuLabel="Tạo chứng từ khác"
          onClick={() => log('Thu tiền')}
          variant="outline"
        >
          <PlusIcon />
          Thu tiền
        </SplitButton>
        <SplitButton
          menu={<CreateVoucherMenu onSelect={log} />}
          menuLabel="Tạo chứng từ khác"
          menuSide="up"
          onClick={() => log('Chi tiền (menu mở lên)')}
        >
          <PlusIcon />
          Menu mở lên
        </SplitButton>
        <SplitButton
          disabled
          menu={<CreateVoucherMenu onSelect={log} />}
          menuLabel="Tạo chứng từ khác"
        >
          <PlusIcon />
          Disabled
        </SplitButton>
        <ItemKindsMenu onSelect={log} />
      </div>
      <DemoLog entry={entry} />
    </div>
  );
};
