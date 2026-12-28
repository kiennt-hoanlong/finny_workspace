import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FIN02_FORMS } from './fin02-forms';
import { choosePeriodAction } from './fiscal-year-app';

import type { TFin02Read } from './fin02-backend';

interface IFin02Opener {
  name: string;
  /** The file of `src/features` that reads, then opens the form. */
  files: string[];
  route: string;
  /** What the dialog reads that its page has not read. */
  reads: TFin02Read[];
  title: string | RegExp;
  /** The button of what it opens, where that is not "Lưu". */
  submit?: string;
  open: () => Promise<void>;
}

const opener = (
  form: string,
  file: string,
  reads: TFin02Read[],
  title: string | RegExp,
): IFin02Opener => {
  const row = FIN02_FORMS.find(({ name }) => name === form);
  if (!row) throw new Error(`No form ${form}`);
  return { name: form, files: [file], route: row.route, reads, title, open: row.open };
};

/** Every dialog of FIN-02 that reads before its form opens (US-09 H27). */
export const FIN02_OPENERS: IFin02Opener[] = [
  opener(
    'Thêm nghiệp vụ mẫu',
    'sample-entry/components/sample-entry-form-dialog.tsx',
    ['/sample-entries/next-code'],
    'Thêm nghiệp vụ mẫu',
  ),
  opener(
    'Thêm nguồn tiền',
    'cash-source/components/cash-source-dialogs.tsx',
    ['/cash-sources/options'],
    'Thêm nguồn tiền',
  ),
  opener(
    'Mở năm tài chính',
    'fiscal-year/components/fiscal-year-form-dialog.tsx',
    ['/fiscal-years/defaults'],
    'Mở năm tài chính',
  ),
  {
    name: 'Sửa năm tài chính',
    files: ['fiscal-year/components/fiscal-year-form-dialog.tsx'],
    route: '/catalogs/fiscal-years',
    reads: ['/fiscal-years/defaults'],
    title: /2027/,
    open: async () => {
      const row = await screen.findByRole('row', { name: /^2027/ });
      await userEvent.click(within(row).getByRole('button', { name: /^Sửa/ }));
    },
  },
  {
    name: 'Khóa kỳ',
    files: ['fiscal-year/components/period-lock-dialog.tsx'],
    route: '/catalogs/fiscal-years/fy-2027',
    reads: ['/accounting-periods/:id/lock-preview'],
    title: 'Khóa kỳ',
    submit: 'Khóa kỳ',
    open: async () => {
      const row = (await screen.findByText('01/01/2027')).closest('tr');
      if (row) await choosePeriodAction(row, 'Khóa kỳ');
    },
  },
  opener(
    'Gắn tài khoản vào chỉ tiêu',
    'report-line/components/report-line-form-dialog.tsx',
    ['/accounts'],
    /.+/,
  ),
  opener(
    'Thêm dòng nối lưu chuyển tiền',
    'cash-flow-mapping/components/cash-flow-mapping-form-dialog.tsx',
    ['/cash-flow-mappings/choices'],
    /.+/,
  ),
];
