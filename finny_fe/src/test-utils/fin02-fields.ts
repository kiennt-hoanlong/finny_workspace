import {
  ACCOUNT_QUERY_MAX_LENGTH,
  CURRENCY_CODE_LENGTH,
  EXPENSE_ITEM_CODE_MAX_LENGTH,
  EXPENSE_ITEM_DOCUMENT_MAX_ORDER,
  EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH,
  MISA_ACCOUNT_QUERY_MAX_LENGTH,
  NUMBERING_LATEST_NUMBER_MAX_LENGTH,
  NUMBERING_PREFIX_MAX_LENGTH,
  NUMBERING_SEQ_LENGTH_MAX,
  PROJECT_CODE_MAX_LENGTH,
  PROJECT_SUB_ITEM_CODE_MAX_LENGTH,
  REGULATION_DOCUMENT_NO_MAX_LENGTH,
  SAMPLE_ENTRY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FIN02_VOUCHER_TYPE } from './fin02-backend';
import { FIN02_FORMS } from './fin02-forms';

interface IFin02Field {
  /** As the sentence calls it. */
  name: string;
  /** The file of `src/features` that has the box. */
  file: string;
  route: string;
  open: () => Promise<void>;
  /** The box, by its label. */
  label: string | RegExp;
  max: number;
  /** A character the box takes. */
  character: string;
}

const press = async (name: string | RegExp, inside: HTMLElement = document.body): Promise<void> =>
  userEvent.click(await within(inside).findByRole('button', { name }));

const ofForm = (
  form: string,
  field: Omit<IFin02Field, 'route' | 'open' | 'character'> & { character?: string },
  prepare?: () => Promise<void>,
): IFin02Field => {
  const row = FIN02_FORMS.find(({ name }) => name === form);
  if (!row) throw new Error(`No form ${form}`);
  const open = async (): Promise<void> => {
    await row.open();
    await screen.findByRole('button', { name: /^Lưu/ });
    await prepare?.();
  };
  return { character: 'A', ...field, route: row.route, open };
};

const DOCUMENT_ROW = 'expense-item/components/expense-item-document-row.tsx';
const addDocument = async (): Promise<void> => press('Thêm dòng');

/** The boxes of FIN-02 with a length limit (US-06 H36): each cuts a long paste and says so. */
export const FIN02_LIMITED_FIELDS: IFin02Field[] = [
  ofForm('Thêm hạng mục chi phí', {
    name: 'Mã hạng mục',
    file: 'expense-item/components/expense-item-code-field.tsx',
    label: 'Mã hạng mục',
    max: EXPENSE_ITEM_CODE_MAX_LENGTH,
  }),
  ofForm('Thêm dự án', {
    name: 'Mã dự án',
    file: 'project/components/code-field.tsx',
    label: 'Mã dự án',
    max: PROJECT_CODE_MAX_LENGTH,
  }),
  ofForm('Thêm hạng mục con', {
    name: 'Mã hạng mục con',
    file: 'project/components/code-field.tsx',
    label: 'Mã hạng mục con',
    max: PROJECT_SUB_ITEM_CODE_MAX_LENGTH,
  }),
  ofForm('Thêm loại tiền', {
    name: 'Mã loại tiền',
    file: 'currency/components/currency-form-dialog.tsx',
    label: 'Mã loại tiền',
    max: CURRENCY_CODE_LENGTH,
  }),
  ofForm('Thêm quy chế', {
    name: 'Số văn bản',
    file: 'accounting-policy/components/regulation-form-dialog.tsx',
    label: 'Số văn bản',
    max: REGULATION_DOCUMENT_NO_MAX_LENGTH,
  }),
  ofForm('Thiết lập đánh số', {
    name: 'Tiền tố',
    file: 'numbering-rule/components/numbering-rule-fields.tsx',
    label: 'Tiền tố',
    max: NUMBERING_PREFIX_MAX_LENGTH,
  }),
  ofForm('Thiết lập đánh số', {
    name: 'Số chứng từ gần nhất',
    file: 'numbering-rule/components/latest-number-field.tsx',
    label: /^Số chứng từ gần nhất/,
    max: NUMBERING_LATEST_NUMBER_MAX_LENGTH,
  }),
  ofForm(
    'Thêm nghiệp vụ mẫu',
    {
      name: 'Diễn giải dòng',
      file: 'sample-entry/components/sample-entry-lines-editor.tsx',
      label: 'Diễn giải dòng 1',
      max: SAMPLE_ENTRY_TEXT_MAX_LENGTH,
    },
    async () => {
      if (!screen.queryByLabelText('Diễn giải dòng 1')) await press('Thêm dòng');
    },
  ),
  {
    name: 'Độ dài phần số gợi ý',
    file: 'voucher-type/components/voucher-type-numbering-fields.tsx',
    route: `/catalogs/voucher-types/${FIN02_VOUCHER_TYPE.id}`,
    open: async () => {
      const [edit] = await screen.findAllByRole('button', { name: 'Sửa' });
      if (edit) await userEvent.click(edit);
    },
    label: 'Độ dài phần số gợi ý',
    max: String(NUMBERING_SEQ_LENGTH_MAX).length,
    character: '1',
  },
  ofForm(
    'Thêm hạng mục chi phí',
    {
      name: 'Tên hồ sơ',
      file: DOCUMENT_ROW,
      label: 'Tên hồ sơ',
      max: EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH,
    },
    addDocument,
  ),
  ofForm(
    'Thêm hạng mục chi phí',
    {
      name: 'Thứ tự hiển thị',
      file: DOCUMENT_ROW,
      label: 'Thứ tự hiển thị',
      max: String(EXPENSE_ITEM_DOCUMENT_MAX_ORDER).length,
      character: '1',
    },
    addDocument,
  ),
  ofForm('Mở năm tài chính', {
    name: 'Năm',
    file: 'fiscal-year/components/fiscal-year-period-fields.tsx',
    label: 'Năm',
    max: 4,
    character: '2',
  }),
  {
    name: 'Ô tìm',
    file: 'account/components/account-filters.tsx',
    route: '/catalogs/accounts',
    open: async () => {
      await screen.findByRole('searchbox');
    },
    label: /^Tìm theo số hiệu/,
    max: ACCOUNT_QUERY_MAX_LENGTH,
    character: 'a',
  },
  {
    name: 'Ô tìm',
    file: 'misa-account/components/misa-account-filters.tsx',
    route: '/catalogs/misa-accounts',
    open: async () => {
      await screen.findByRole('searchbox');
    },
    label: /^Tìm theo mã/,
    max: MISA_ACCOUNT_QUERY_MAX_LENGTH,
    character: 'a',
  },
];
