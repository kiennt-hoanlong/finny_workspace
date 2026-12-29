import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FIN02_EXPENSE_ITEM, FIN02_PROJECT, FIN02_VOUCHER_TYPE } from './fin02-backend';

interface IFin02Form {
  name: string;
  /** The files of `src/features` that hold the dialog and its fields' form. */
  files: string[];
  route: string;
  open: () => Promise<void>;
  change: (form: HTMLElement) => Promise<void>;
}

export const press = async (
  name: string | RegExp,
  inside: HTMLElement = document.body,
): Promise<void> => userEvent.click(await within(inside).findByRole('button', { name }));

const rowOf = async (name: RegExp): Promise<HTMLElement> => screen.findByRole('row', { name });

export const pressInRow = async (row: RegExp, button: string | RegExp): Promise<void> =>
  press(button, await rowOf(row));

export const chooseInRow = async (row: RegExp, action: string | RegExp): Promise<void> => {
  const [more] = within(await rowOf(row))
    .getAllByRole('button')
    .toReversed();
  if (more) await userEvent.click(more);
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
};

/** Types at the end of a text field. */
export const typeIn =
  (label: string | RegExp, text = '9') =>
  async (form: HTMLElement): Promise<void> =>
    userEvent.type(within(form).getByLabelText(label), text);

/** Picks the last option of a list. */
const pickLast =
  (label: string | RegExp) =>
  async (form: HTMLElement): Promise<void> => {
    await userEvent.click(within(form).getByRole('combobox', { name: label }));
    const last = (await screen.findAllByRole('option')).at(-1);
    if (last) await userEvent.click(last);
  };

const CATALOGS = '/catalogs';
const CHOICES = `${CATALOGS}/accounting-policies?tab=choices`;

/** Picks the account whose detail has the buttons. */
export const openAccount = async (button: string): Promise<void> => {
  const [inTree] = await screen.findAllByText('Chi phí bán hàng');
  // Selected already when the address says so.
  if (inTree && !screen.queryByRole('region', { name: 'Chi tiết tài khoản' })) {
    await userEvent.click(inTree);
  }
  const detail = await screen.findByRole('region', { name: 'Chi tiết tài khoản' });
  await press(button, detail);
};

/**
 * Every form of FIN-02 (US-01 H47). A new one goes here:
 * the test over this table checks how it is left.
 */
export const FIN02_FORMS: IFin02Form[] = [
  {
    name: 'Thêm tài khoản con',
    files: ['account/components/account-form-dialog.tsx'],
    route: `${CATALOGS}/accounts`,
    open: async () => openAccount('Thêm tài khoản con'),
    change: typeIn('Tên tài khoản'),
  },
  {
    name: 'Sửa tài khoản',
    files: ['account/components/account-form-dialog.tsx'],
    route: `${CATALOGS}/accounts`,
    open: async () => openAccount('Sửa'),
    change: typeIn('Tên tài khoản'),
  },
  {
    name: 'Sửa tham số',
    files: ['accounting-policy/components/parameter-dialog.tsx'],
    route: CHOICES,
    open: async () => pressInRow(/^Hạn khóa kỳ/, 'Sửa'),
    change: typeIn('Giá trị mới'),
  },
  {
    name: 'Sửa lựa chọn của Tổng giám đốc',
    files: ['accounting-policy/components/ceo-option-dialog.tsx'],
    route: CHOICES,
    open: async () => pressInRow(/^Số ngày nhắc lại/, 'Sửa'),
    change: typeIn('Giá trị'),
  },
  {
    name: 'Sửa lựa chọn chính sách',
    files: ['accounting-policy/components/policy-choice-dialog.tsx'],
    route: CHOICES,
    open: async () => pressInRow(/^Ngưỡng ghi nhận tài sản cố định/, 'Sửa'),
    change: typeIn('Căn cứ pháp lý'),
  },
  {
    name: 'Thêm quy chế',
    files: ['accounting-policy/components/regulation-form-dialog.tsx'],
    route: `${CATALOGS}/accounting-policies`,
    open: async () => press('Thêm quy chế'),
    change: typeIn('Số văn bản'),
  },
  {
    name: 'Thêm loại tiền',
    files: ['currency/components/currency-form-dialog.tsx'],
    route: `${CATALOGS}/currencies`,
    open: async () => press('Thêm loại tiền'),
    change: typeIn('Tên loại tiền'),
  },
  {
    name: 'Thêm nguồn tiền',
    files: ['cash-source/components/cash-source-form-shell.tsx'],
    route: `${CATALOGS}/cash-sources`,
    open: async () => press('Thêm nguồn tiền'),
    change: typeIn('Tên nguồn tiền'),
  },
  {
    name: 'Đổi người giữ quỹ',
    files: ['cash-source/components/custodian-dialog.tsx'],
    route: `${CATALOGS}/cash-sources`,
    open: async () => chooseInRow(/^TM-HL /, /^Đổi người giữ quỹ/),
    change: pickLast('Người giữ quỹ mới'),
  },
  {
    name: 'Thêm hạng mục chi phí',
    files: ['expense-item/components/expense-item-form-dialog.tsx'],
    route: `${CATALOGS}/expense-items`,
    open: async () => press('Thêm hạng mục'),
    change: typeIn('Tên hạng mục'),
  },
  {
    name: 'Sửa hạng mục chi phí, từ trang của hạng mục',
    files: ['expense-item/components/expense-item-form-dialog.tsx'],
    route: `${CATALOGS}/expense-items/${FIN02_EXPENSE_ITEM.id}`,
    open: async () => press('Sửa'),
    change: typeIn('Tên hạng mục'),
  },
  {
    name: 'Thêm dự án',
    files: ['project/components/project-form-dialog.tsx'],
    route: `${CATALOGS}/projects`,
    open: async () => press('Thêm dự án'),
    change: typeIn('Tên dự án'),
  },
  {
    name: 'Thêm hạng mục con',
    files: ['project/components/sub-item-form-dialog.tsx'],
    route: `${CATALOGS}/projects/${FIN02_PROJECT.id}`,
    open: async () => press('Thêm hạng mục con'),
    change: typeIn(/^Tên/),
  },
  {
    name: 'Thiết lập đánh số',
    files: ['numbering-rule/components/numbering-rule-dialog.tsx'],
    route: `${CATALOGS}/numbering-rules`,
    open: async () => pressInRow(/^Phiếu thu/, 'Thiết lập'),
    change: typeIn(/^Tiền tố/),
  },
  {
    name: 'Quy định đính kèm',
    files: ['voucher-type/components/attachment-rule-dialog.tsx'],
    route: `${CATALOGS}/voucher-types/${FIN02_VOUCHER_TYPE.id}`,
    open: async () => press('Thêm quy định riêng'),
    change: typeIn('Ghi chú'),
  },
  {
    name: 'Thêm nghiệp vụ mẫu',
    files: ['sample-entry/components/sample-entry-form-shell.tsx'],
    route: `${CATALOGS}/sample-entries`,
    open: async () => press('Thêm nghiệp vụ mẫu'),
    change: typeIn(/^Tên nghiệp vụ/),
  },
  {
    name: 'Thêm tài khoản ngầm định',
    files: ['default-account/components/default-account-form-dialog.tsx'],
    route: `${CATALOGS}/default-accounts`,
    open: async () => press('Thêm'),
    change: pickLast('Loại chứng từ'),
  },
  {
    name: 'Gắn tài khoản vào chỉ tiêu',
    files: ['report-line/components/report-line-form-dialog.tsx'],
    route: `${CATALOGS}/report-lines?line=131`,
    open: async () => press('Thêm dòng'),
    change: pickLast(/^Tài khoản/),
  },
  {
    name: 'Thêm dòng nối lưu chuyển tiền',
    files: ['cash-flow-mapping/components/cash-flow-mapping-form-dialog.tsx'],
    route: `${CATALOGS}/cash-flow-mappings`,
    open: async () => press('Thêm dòng'),
    change: pickLast(/^Chiều/),
  },
  {
    name: 'Sửa dòng tra MISA',
    files: ['misa-account/components/misa-account-edit-dialog.tsx'],
    route: `${CATALOGS}/misa-accounts`,
    open: async () => pressInRow(/^1122/, /Sửa/),
    change: pickLast(/Tài khoản Finny/),
  },
  {
    name: 'Sửa năm tài chính',
    files: ['fiscal-year/components/fiscal-year-form.tsx'],
    route: `${CATALOGS}/fiscal-years`,
    open: async () => pressInRow(/^2027/, 'Sửa'),
    change: typeIn('Số văn bản thông báo cơ quan thuế'),
  },
  {
    name: 'Mở năm tài chính',
    files: ['fiscal-year/components/fiscal-year-form.tsx'],
    route: `${CATALOGS}/fiscal-years`,
    open: async () => press('Mở năm tài chính'),
    change: typeIn('Số văn bản thông báo cơ quan thuế'),
  },
];
