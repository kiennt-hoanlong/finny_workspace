import { FIN02_EXPENSE_ITEM, FIN02_PROJECT, FIN02_VOUCHER_TYPE, FIN02_YEAR } from './fin02-backend';

import type { TFin02Read } from './fin02-backend';

interface IFin02Screen {
  name: string;
  route: string;
  /** The read the screen shows; two for a page made of two. */
  reads: TFin02Read[];
  /** A text of what was read, which must stay when reading again fails. */
  shows: string | RegExp;
  /** A failed first read has a place of its own, not the common screen of a failed load. */
  ownFailure?: boolean;
  /** What was read stays on screen even when the server refuses to show it again. */
  isKeptWhenRefused?: boolean;
}

/**
 * Every screen of FIN-02 that reads from the server (plan.md of US-19, "Màn hình C4"). A new one
 * goes here: the test over this table checks that a failed reload does not take the screen away.
 */
export const FIN02_SCREENS: IFin02Screen[] = [
  {
    name: 'Hệ thống tài khoản',
    route: '/catalogs/accounts',
    reads: ['/accounts'],
    shows: 'Chi phí bán hàng',
  },
  {
    name: 'Bảng tra tài khoản MISA cũ',
    route: '/catalogs/misa-accounts',
    reads: ['/misa-accounts'],
    shows: 'Ngoại tệ',
    ownFailure: true,
    isKeptWhenRefused: true,
  },
  { name: 'Loại tiền', route: '/catalogs/currencies', reads: ['/currencies'], shows: 'VND' },
  {
    name: 'Nguồn tiền',
    route: '/catalogs/cash-sources',
    reads: ['/cash-sources'],
    shows: 'VCB-HL',
  },
  {
    name: 'Chính sách kế toán, quy chế',
    route: '/catalogs/accounting-policies',
    reads: ['/accounting-regulations'],
    shows: '01/2027/QC-HL',
  },
  {
    name: 'Chính sách kế toán, năm',
    route: '/catalogs/accounting-policies?tab=choices',
    reads: ['/fiscal-years'],
    isKeptWhenRefused: true,
    shows: 'Lựa chọn chính sách năm 2027',
  },
  {
    name: 'Chính sách kế toán, lựa chọn của một năm',
    route: '/catalogs/accounting-policies?tab=choices',
    reads: ['/accounting-policies/:id'],
    isKeptWhenRefused: true,
    shows: 'Lựa chọn chính sách năm 2027',
  },
  {
    name: 'Chính sách kế toán, tham số kiểm soát',
    route: '/catalogs/accounting-policies?tab=choices',
    reads: ['/control-settings'],
    shows: 'Tham số kiểm soát',
  },
  {
    name: 'Hạng mục chi phí',
    route: '/catalogs/expense-items',
    reads: ['/expense-items'],
    shows: FIN02_EXPENSE_ITEM.code,
  },
  { name: 'Dự án', route: '/catalogs/projects', reads: ['/projects'], shows: FIN02_PROJECT.code },
  {
    name: 'Quy tắc đánh số',
    route: '/catalogs/numbering-rules',
    reads: ['/numbering-rules'],
    shows: 'Phiếu thu',
  },
  {
    name: 'Loại chứng từ',
    route: '/catalogs/voucher-types',
    reads: ['/voucher-types'],
    shows: FIN02_VOUCHER_TYPE.name,
  },
  {
    name: 'Nghiệp vụ mẫu',
    route: '/catalogs/sample-entries',
    reads: ['/sample-entries'],
    shows: 'NV060',
  },
  {
    name: 'Tài khoản ngầm định',
    route: '/catalogs/default-accounts',
    reads: ['/default-accounts'],
    shows: /Phiếu chi/,
  },
  {
    name: 'Chỉ tiêu báo cáo',
    route: '/catalogs/report-lines?line=131',
    reads: ['/report-lines'],
    shows: 'Dòng gắn tài khoản của chỉ tiêu 131',
  },
  {
    name: 'Chỉ tiêu báo cáo, bảng tài khoản gắn',
    route: '/catalogs/report-lines?line=131',
    reads: ['/report-lines/:id/accounts'],
    shows: 'Tổng dư Nợ chi tiết theo đối tác',
    ownFailure: true,
  },
  {
    name: 'Nối lưu chuyển tiền',
    route: '/catalogs/cash-flow-mappings',
    reads: ['/cash-flow-mappings'],
    shows: /^331/,
  },
  {
    name: 'Năm và kỳ',
    route: '/catalogs/fiscal-years',
    reads: ['/fiscal-years'],
    shows: '2027',
  },
  {
    name: 'Xác nhận của Tổng giám đốc',
    route: '/system/ceo-approvals',
    reads: ['/approvals'],
    shows: /VCB-HL/,
  },
  {
    name: 'Chi tiết hạng mục chi phí',
    route: `/catalogs/expense-items/${FIN02_EXPENSE_ITEM.id}`,
    reads: ['/expense-items/:id'],
    shows: FIN02_EXPENSE_ITEM.code,
  },
  {
    name: 'Chi tiết dự án',
    route: `/catalogs/projects/${FIN02_PROJECT.id}`,
    reads: ['/projects/:id'],
    shows: FIN02_PROJECT.code,
  },
  {
    name: 'Các kỳ của một năm',
    route: `/catalogs/fiscal-years/${FIN02_YEAR.id}`,
    reads: ['/fiscal-years/:id', '/fiscal-years/:id/periods'],
    shows: '01/01/2027',
  },
  {
    name: 'Chi tiết loại chứng từ',
    route: `/catalogs/voucher-types/${FIN02_VOUCHER_TYPE.id}`,
    reads: ['/voucher-types/:id'],
    shows: FIN02_VOUCHER_TYPE.name,
  },
];
