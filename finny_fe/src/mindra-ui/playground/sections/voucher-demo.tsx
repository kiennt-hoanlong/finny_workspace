import { DateInput, Field, FieldGroup, FieldLabel, Lookup, NumberInput } from '../../components';
import { ACCOUNTS, PARTNERS } from '../sample-data';
import styles from './sections.module.css';

/** Sample voucher form (Figma "Phiếu chi"): horizontal fields with the entry inputs. */
export const VoucherDemo = () => (
  <FieldGroup className={styles.voucher}>
    <Field orientation="horizontal">
      <FieldLabel htmlFor="voucher-partner">Đối tượng</FieldLabel>
      <Lookup
        codeLabel="Mã"
        defaultValue="ncc001"
        emptyText="Không có kết quả"
        id="voucher-partner"
        nameLabel="Tên"
        options={PARTNERS}
      />
    </Field>
    <Field orientation="horizontal">
      <FieldLabel htmlFor="voucher-account">TK Nợ</FieldLabel>
      <Lookup
        codeLabel="Mã"
        emptyText="Không có kết quả"
        id="voucher-account"
        nameLabel="Tên"
        options={ACCOUNTS}
        placeholder="Chọn tài khoản"
      />
    </Field>
    <Field orientation="horizontal">
      <FieldLabel htmlFor="voucher-credit-account">TK Có (menu căn phải)</FieldLabel>
      <Lookup
        align="end"
        codeLabel="Mã"
        emptyText="Không có kết quả"
        id="voucher-credit-account"
        nameLabel="Tên"
        options={ACCOUNTS}
        placeholder="Chọn tài khoản"
      />
    </Field>
    <Field orientation="horizontal">
      <FieldLabel htmlFor="voucher-posting-date">Ngày hạch toán</FieldLabel>
      <DateInput
        defaultValue="2026-12-06"
        id="voucher-posting-date"
        pickerLabel="Chọn ngày hạch toán"
        placeholder="dd/mm/yyyy"
      />
    </Field>
    <Field orientation="horizontal">
      <FieldLabel htmlFor="voucher-amount">Số tiền</FieldLabel>
      <NumberInput defaultValue={850000} id="voucher-amount" />
    </Field>
  </FieldGroup>
);
