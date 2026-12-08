import { Field, FieldError, FieldGroup, FieldLabel, Select, SelectOption } from '../../components';
import { DemoLog, useDemoLog } from './demo-log';
import styles from './sections.module.css';

import type { ChangeEvent } from 'react';

const PERIODS = Array.from(
  { length: 12 },
  (_, index) => `${String(index + 1).padStart(2, '0')}/2026`,
);

/** Select with its own list: plain, a disabled option, a long list, Error and disabled. */
export const SelectDemo = () => {
  const [entry, log] = useDemoLog();
  const logValue = (field: string) => (event: ChangeEvent<HTMLSelectElement>) =>
    log(`${field}: ${event.target.value}`);
  return (
    <div aria-label="Select demo" className={styles.demoGrid} role="group">
      <FieldGroup className={styles.voucher}>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="demo-select-status">Trạng thái</FieldLabel>
          <Select defaultValue="draft" id="demo-select-status" onChange={logValue('Trạng thái')}>
            <SelectOption value="draft">Chưa ghi sổ</SelectOption>
            <SelectOption value="posted">Đã ghi sổ</SelectOption>
            <SelectOption value="cancelled">Đã huỷ</SelectOption>
          </Select>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="demo-select-type">Loại chứng từ</FieldLabel>
          <Select defaultValue="payment" id="demo-select-type" onChange={logValue('Loại chứng từ')}>
            <SelectOption value="receipt">Phiếu thu</SelectOption>
            <SelectOption value="payment">Phiếu chi</SelectOption>
            <SelectOption disabled value="debit">
              Giấy báo nợ (khoá)
            </SelectOption>
            <SelectOption value="credit">Giấy báo có</SelectOption>
          </Select>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="demo-select-period">Kỳ kế toán</FieldLabel>
          <Select defaultValue="12/2026" id="demo-select-period" onChange={logValue('Kỳ kế toán')}>
            {PERIODS.map((period) => (
              <SelectOption key={period} value={period}>
                Tháng {period}
              </SelectOption>
            ))}
          </Select>
        </Field>
        <Field data-invalid orientation="horizontal">
          <FieldLabel htmlFor="demo-select-bank">Tài khoản ngân hàng</FieldLabel>
          <Select
            aria-invalid
            defaultValue=""
            id="demo-select-bank"
            onChange={logValue('Tài khoản ngân hàng')}
          >
            <SelectOption value="">Chưa chọn</SelectOption>
            <SelectOption value="vcb">Vietcombank - 0011004</SelectOption>
            <SelectOption value="tcb">Techcombank - 1903566</SelectOption>
          </Select>
          <FieldError>Chọn tài khoản ngân hàng</FieldError>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="demo-select-unit">Đơn vị tính</FieldLabel>
          <Select disabled defaultValue="vnd" id="demo-select-unit">
            <SelectOption value="vnd">VND</SelectOption>
            <SelectOption value="usd">USD</SelectOption>
          </Select>
        </Field>
      </FieldGroup>
      <DemoLog entry={entry} />
    </div>
  );
};
