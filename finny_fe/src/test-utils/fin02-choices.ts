import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FIN02_FORMS } from './fin02-forms';

import type { TFin02Read } from './fin02-backend';

interface IFin02ChoiceRead {
  name: string;
  /** The file of `src/features` that says the read failed. */
  files: string[];
  route: string;
  reads: TFin02Read[];
  open: () => Promise<void>;
  /** A list of the form, and one of its choices once it is read. */
  field: string | RegExp;
  choice: string | RegExp;
  /** The frame of every page reads it as well. */
  isReadByFrame?: boolean;
}

const press = async (name: string | RegExp, inside: HTMLElement = document.body): Promise<void> =>
  userEvent.click(await within(inside).findByRole('button', { name }));

const ofForm = (
  form: string,
  row: Omit<IFin02ChoiceRead, 'name' | 'route' | 'open'>,
): IFin02ChoiceRead => {
  const found = FIN02_FORMS.find(({ name }) => name === form);
  if (!found) throw new Error(`No form ${form}`);
  return { ...row, name: `${form}: ${String(row.field)}`, route: found.route, open: found.open };
};

const EXPENSE_FORM = 'expense-item/components/expense-item-form-dialog.tsx';
const CASH_SOURCE_FORM = 'cash-source/components/cash-source-form-shell.tsx';
const DEFAULT_ACCOUNT_FORM = 'default-account/components/default-account-form-dialog.tsx';
const REGULATION: TFin02Read[] = ['/accounting-regulations/options'];

/** Every list to choose from that a form of FIN-02 reads while it is open (US-07 H29). */
export const FIN02_CHOICES: IFin02ChoiceRead[] = [
  ofForm('Thêm dự án', {
    files: ['project/components/project-form-dialog.tsx'],
    reads: ['/projects/form-options'],
    field: 'Khách hàng',
    choice: 'Công ty CP An Phát',
  }),
  ofForm('Thêm hạng mục con', {
    files: ['project/components/sub-item-form-dialog.tsx'],
    reads: ['/projects/form-options'],
    field: 'Loại chi phí',
    choice: /tiếp khách/,
  }),
  ofForm('Sửa hạng mục chi phí, từ trang của hạng mục', {
    files: [EXPENSE_FORM],
    reads: ['/expense-items'],
    field: 'Nhóm cha',
    choice: /Văn phòng/,
  }),
  ofForm('Thêm hạng mục chi phí', {
    files: [EXPENSE_FORM],
    reads: ['/accounts'],
    field: 'Tài khoản chi phí gợi ý',
    choice: /^641 /,
  }),
  ofForm('Thêm nguồn tiền', {
    files: [CASH_SOURCE_FORM],
    reads: ['/currencies'],
    field: 'Loại tiền',
    choice: 'VND',
  }),
  ofForm('Thêm nguồn tiền', {
    files: [CASH_SOURCE_FORM],
    reads: ['/banks'],
    field: 'Ngân hàng',
    choice: /Vietcombank/,
  }),
  ofForm('Đổi người giữ quỹ', {
    files: ['cash-source/components/custodian-dialog.tsx'],
    reads: ['/cash-sources/options'],
    field: 'Người giữ quỹ mới',
    choice: 'Lê Thu Hà',
  }),
  ofForm('Sửa dòng tra MISA', {
    files: ['misa-account/components/misa-account-edit-dialog.tsx'],
    reads: ['/accounts'],
    field: /Tài khoản Finny/,
    choice: /131/,
  }),
  ofForm('Quy định đính kèm', {
    files: ['voucher-type/components/attachment-rule-dialog.tsx'],
    reads: ['/auth/companies'],
    field: 'Pháp nhân',
    choice: /Mindra/i,
    isReadByFrame: true,
  }),
  ofForm('Thêm dòng nối lưu chuyển tiền', {
    files: ['account/components/shared-account-lookup.tsx'],
    reads: ['/accounts'],
    field: /^Tài khoản đối ứng/,
    choice: /131/,
  }),
  ofForm('Thêm tài khoản ngầm định', {
    files: [DEFAULT_ACCOUNT_FORM],
    reads: ['/accounts'],
    field: /^Tài khoản/,
    choice: /131/,
  }),
  ofForm('Sửa lựa chọn chính sách', {
    files: ['accounting-policy/components/policy-choice-dialog.tsx'],
    reads: REGULATION,
    field: 'Quy chế dẫn chiếu',
    choice: '01/2027/QC-HL',
  }),
  {
    name: 'Bỏ khóa ghi sổ: quy chế',
    files: ['account/components/account-unlock-field.tsx'],
    route: '/catalogs/accounts',
    reads: REGULATION,
    open: async () => {
      const [locked] = await screen.findAllByText('Tài khoản đang khóa');
      if (locked) await userEvent.click(locked);
      await press('Sửa', await screen.findByRole('region', { name: 'Chi tiết tài khoản' }));
      const form = await screen.findByRole('dialog');
      await userEvent.click(within(form).getByRole('switch', { name: 'Khóa ghi sổ' }));
    },
    field: 'Quy chế làm căn cứ bỏ khóa ghi sổ',
    choice: '01/2027/QC-HL',
  },
];
