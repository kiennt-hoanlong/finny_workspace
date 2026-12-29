import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { makeAccount } from './account';
import { makeCashFlowMapping } from './cash-flow-mapping';
import { makeCashSource, makeCurrency } from './cash-source';
import { makeDefaultAccount } from './default-account';
import {
  FIN02_EXPENSE_ITEM,
  FIN02_NUMBERING,
  FIN02_POLICY_YEAR,
  FIN02_PROJECT,
  FIN02_REGULATION,
  FIN02_SETTINGS,
  FIN02_YEAR,
} from './fin02-backend';
import { chooseInRow, FIN02_FORMS, openAccount, press, pressInRow, typeIn } from './fin02-forms';
import { makeMisaAccount, makeMisaTarget } from './misa-account';
import { makeProject, makeSubItem } from './project';
import { makeReportLineAccount } from './report-line';
import { makeSampleEntry } from './sample-entry';
import { makeAttachmentRule } from './voucher-type';

interface IFin02DialogScreen {
  name: string;
  /** The files of `src/features` that hold the dialog of the screen. */
  files: string[];
  route: string;
  /** Opens a form of the screen that "Lưu" sends as it is once `change` is done. */
  openFirst: () => Promise<void>;
  change: (form: HTMLElement) => Promise<void>;
  /** What the server answers to that save. */
  saved: object;
  /** What the screen says of it. */
  said: RegExp;
  /** The form of FIN02_FORMS opened meanwhile, on the same screen; without one, the first again. */
  second?: string;
}

/** "Sửa" of a row, as a button of it or in its menu. */
const editRow = (row: RegExp) => async (): Promise<void> => {
  const cells = within(await screen.findByRole('row', { name: row }));
  const button = cells
    .queryAllByRole('button', { name: /^Sửa/ })
    .find((candidate) => !candidate.hasAttribute('aria-haspopup'));
  if (button) await userEvent.click(button);
  else await chooseInRow(row, /^Sửa/);
};

const routeOf = (form: string): string => {
  const row = FIN02_FORMS.find(({ name }) => name === form);
  if (!row) throw new Error(`No form ${form}`);
  return row.route;
};

const onScreenOf = (
  second: string,
  row: Omit<IFin02DialogScreen, 'second' | 'route'>,
): IFin02DialogScreen => ({ ...row, second, route: routeOf(second) });

/** Every screen of FIN-02 that opens forms (US-03 H125). */
export const FIN02_DIALOG_SCREENS: IFin02DialogScreen[] = [
  onScreenOf('Thêm loại tiền', {
    name: 'Loại tiền',
    files: ['currency/components/currency-screen.tsx'],
    openFirst: editRow(/^VND/),
    change: typeIn('Tên loại tiền'),
    saved: makeCurrency(),
    said: /Đã lưu .*VND/,
  }),
  onScreenOf('Thêm nguồn tiền', {
    name: 'Nguồn tiền',
    files: ['cash-source/use-cash-source-actions.ts'],
    openFirst: editRow(/^TM-HL/),
    change: typeIn('Tên nguồn tiền'),
    saved: { warnings: [], source: makeCashSource({ id: 'cs-tm', code: 'TM-HL' }) },
    said: /Đã lưu .*TM-HL/,
  }),
  onScreenOf('Mở năm tài chính', {
    name: 'Năm tài chính',
    files: ['fiscal-year/components/fiscal-year-screen.tsx'],
    openFirst: editRow(/^2027/),
    change: typeIn('Số văn bản thông báo cơ quan thuế'),
    saved: FIN02_YEAR,
    said: /Đã lưu năm tài chính 2027/,
  }),
  onScreenOf('Thêm tài khoản con', {
    name: 'Hệ thống tài khoản',
    files: ['account/components/account-row-actions.tsx'],
    openFirst: async () => openAccount('Sửa'),
    change: typeIn('Tên tài khoản'),
    saved: makeAccount({ id: 'a-641', code: '641', name: 'Chi phí', parentId: null, level: 1 }),
    said: /Đã lưu tài khoản 641/,
  }),
  onScreenOf('Sửa tham số', {
    name: 'Tham số kiểm soát',
    files: ['accounting-policy/components/control-settings-section.tsx'],
    openFirst: async () => pressInRow(/^Số ngày nhắc lại/, 'Sửa'),
    change: typeIn('Giá trị', '{Backspace}7'),
    saved: FIN02_SETTINGS,
    said: /Đã lưu lựa chọn/,
  }),
  onScreenOf('Sửa lựa chọn chính sách', {
    name: 'Lựa chọn chính sách theo năm',
    files: ['accounting-policy/use-policy-year-editor.ts'],
    openFirst: async () => pressInRow(/^Ngưỡng ghi nhận tài sản cố định/, 'Sửa'),
    change: typeIn('Căn cứ pháp lý'),
    saved: FIN02_POLICY_YEAR,
    said: /Đã lưu lựa chọn/,
  }),
  onScreenOf('Thêm quy chế', {
    name: 'Quy chế',
    files: ['accounting-policy/components/regulation-tab.tsx'],
    openFirst: editRow(/01\/2027/),
    change: typeIn('Nội dung'),
    saved: FIN02_REGULATION,
    said: /Đã lưu quy chế/,
  }),
  onScreenOf('Thêm hạng mục chi phí', {
    name: 'Hạng mục chi phí',
    files: ['expense-item/use-expense-item-actions.ts'],
    openFirst: editRow(new RegExp(`^${FIN02_EXPENSE_ITEM.code} `)),
    change: typeIn('Tên hạng mục'),
    saved: FIN02_EXPENSE_ITEM,
    said: /Đã lưu/,
  }),
  onScreenOf('Thêm dự án', {
    name: 'Dự án',
    files: ['project/use-project-actions.ts'],
    openFirst: editRow(/^DA-2027-01/),
    change: typeIn('Tên dự án'),
    saved: makeProject(),
    said: /Đã lưu .*DA-2027-01/,
  }),
  {
    name: 'Dự án, trang chi tiết',
    files: ['project/components/project-detail-screen.tsx', 'project/use-project-actions.ts'],
    route: `/catalogs/projects/${FIN02_PROJECT.id}`,
    openFirst: editRow(/^DA-2027-01/),
    change: typeIn('Tên dự án'),
    saved: makeProject(),
    said: /Đã lưu .*DA-2027-01/,
  },
  {
    name: 'Hạng mục chi phí, trang chi tiết',
    files: ['expense-item/use-expense-item-actions.ts'],
    route: `/catalogs/expense-items/${FIN02_EXPENSE_ITEM.id}`,
    openFirst: async () => press('Sửa'),
    change: typeIn('Tên hạng mục'),
    saved: FIN02_EXPENSE_ITEM,
    said: /Đã lưu/,
  },
  onScreenOf('Thêm hạng mục con', {
    name: 'Hạng mục con',
    files: ['project/use-sub-item-actions.ts'],
    openFirst: editRow(new RegExp(makeSubItem().name)),
    change: typeIn(/^Tên/),
    saved: makeSubItem(),
    said: /Đã lưu/,
  }),
  onScreenOf('Thiết lập đánh số', {
    name: 'Quy tắc đánh số',
    files: ['numbering-rule/use-numbering-actions.ts'],
    openFirst: async () => pressInRow(/^Phiếu thu/, 'Thiết lập'),
    change: typeIn(/^Tiền tố/),
    saved: FIN02_NUMBERING.rows[0] ?? {},
    said: /Đã thiết lập đánh số/,
  }),
  onScreenOf('Quy định đính kèm', {
    name: 'Quy định đính kèm',
    files: ['voucher-type/components/attachment-rules-card.tsx'],
    openFirst: editRow(/^Mọi pháp nhân/),
    change: typeIn('Ghi chú'),
    saved: makeAttachmentRule(),
    said: /Đã lưu quy định/,
  }),
  onScreenOf('Thêm nghiệp vụ mẫu', {
    name: 'Nghiệp vụ mẫu',
    files: ['sample-entry/use-sample-entry-actions.ts'],
    openFirst: async () => {
      await press(makeSampleEntry().code);
      await press('Sửa', await screen.findByRole('dialog'));
    },
    change: typeIn(/^Tên nghiệp vụ/),
    saved: makeSampleEntry(),
    said: /Đã lưu/,
  }),
  onScreenOf('Thêm tài khoản ngầm định', {
    name: 'Tài khoản ngầm định',
    files: ['default-account/use-default-account-list-actions.ts'],
    openFirst: async () => {
      const [, row] = await screen.findAllByRole('row');
      if (row) await press(/^Sửa/, row);
    },
    change: async () => undefined,
    saved: makeDefaultAccount(),
    said: /Đã lưu/,
  }),
  onScreenOf('Gắn tài khoản vào chỉ tiêu', {
    name: 'Chỉ tiêu báo cáo',
    files: ['report-line/use-report-line-actions.ts'],
    openFirst: async () => {
      const edit = (await screen.findAllByRole('button', { name: /^Sửa/ })).at(-1);
      if (edit) await userEvent.click(edit);
    },
    change: async () => undefined,
    saved: makeReportLineAccount(),
    said: /Đã lưu/,
  }),
  onScreenOf('Thêm dòng nối lưu chuyển tiền', {
    name: 'Bảng nối lưu chuyển tiền',
    files: ['cash-flow-mapping/use-cash-flow-mapping-actions.ts'],
    openFirst: async () => press(/^Sửa/, (await screen.findAllByRole('row')).at(-1)),
    change: async () => undefined,
    saved: makeCashFlowMapping(),
    said: /Đã đổi dòng/,
  }),
  onScreenOf('Sửa dòng tra MISA', {
    name: 'Bảng tra MISA cũ',
    files: ['misa-account/components/misa-account-screen.tsx'],
    openFirst: editRow(/^1122/),
    change: async () => undefined,
    saved: makeMisaAccount({ code: '1122', finnyAccount: makeMisaTarget('1122') }),
    said: /Đã đổi dòng tra/,
  }),
];
