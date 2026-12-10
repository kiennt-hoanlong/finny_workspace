import {
  BanknoteIcon,
  BarChartIcon,
  BookIcon,
  BuildingIcon,
  FileCheckIcon,
  HomeIcon,
  LandmarkIcon,
  ListIcon,
  PercentIcon,
  ReceiptIcon,
  SettingsIcon,
  ShoppingBagIcon,
  UsersIcon,
  WrenchIcon,
} from '../icons';

import type { ISidebarSection } from '../blocks';
import type { ILookupOption } from '../components';

/** Sample data of the playground, shaped like the Figma "Phiếu chi" screens. */
export const PARTNERS: ILookupOption[] = [
  { value: 'ncc001', code: 'NCC001', name: 'Công ty TNHH Văn phòng phẩm Minh An' },
  { value: 'ncc002', code: 'NCC002', name: 'Công ty CP Thiết bị Đông Á' },
  { value: 'kh001', code: 'KH001', name: 'Công ty TNHH Thương mại Hoà Bình' },
  { value: 'nv001', code: 'NV001', name: 'Nguyễn Văn Bình' },
];

export const ACCOUNTS: ILookupOption[] = [
  { value: '1111', code: '1111', name: 'Tiền Việt Nam' },
  { value: '1121', code: '1121', name: 'Tiền gửi ngân hàng' },
  { value: '131', code: '131', name: 'Phải thu của khách hàng' },
  { value: '331', code: '331', name: 'Phải trả cho người bán' },
  { value: '6422', code: '6422', name: 'Chi phí quản lý doanh nghiệp' },
];

export const LOOKUP_TEXT = { codeLabel: 'Mã', nameLabel: 'Tên', emptyText: 'Không có kết quả' };

export interface IVoucher {
  id: string;
  number: string;
  date: string;
  description: string;
  partner: string;
  amount: number;
  isPosted: boolean;
}

export const VOUCHERS: IVoucher[] = [
  {
    id: 'pc125',
    number: 'PC00125',
    date: '06/12/2026',
    description: 'Chi mua văn phòng phẩm tháng 12',
    partner: 'Văn phòng phẩm Minh An',
    amount: 2450000,
    isPosted: false,
  },
  {
    id: 'pc124',
    number: 'PC00124',
    date: '05/12/2026',
    description: 'Chi bảo dưỡng điều hoà',
    partner: 'Điện lạnh Hoà Phát',
    amount: 1500000,
    isPosted: true,
  },
  {
    id: 'pc123',
    number: 'PC00123',
    date: '04/12/2026',
    description: 'Tạm ứng công tác phí',
    partner: 'Nguyễn Văn Bình',
    amount: 5000000,
    isPosted: true,
  },
  {
    id: 'pc122',
    number: 'PC00122',
    date: '02/12/2026',
    description: 'Chi tiền điện tháng 11',
    partner: 'Điện lực Hà Nội',
    amount: 3820500,
    isPosted: false,
  },
];

export interface IVoucherLine {
  id: string;
  description: string;
  debit: string | null;
  credit: string | null;
  amount: number | null;
  partner: string | null;
}

export const VOUCHER_LINES: IVoucherLine[] = [
  {
    id: 'l1',
    description: 'Giấy in A4 (20 ram)',
    debit: '6422',
    credit: '1111',
    amount: 1200000,
    partner: 'ncc001',
  },
  {
    id: 'l2',
    description: 'Bút bi, sổ ghi chép',
    debit: '6422',
    credit: '1111',
    amount: 850000,
    partner: 'ncc001',
  },
  {
    id: 'l3',
    description: 'Kẹp tài liệu, ghim bấm',
    debit: '6422',
    credit: '1111',
    amount: 400000,
    partner: 'ncc001',
  },
];

export interface IAccountNode {
  code: string;
  name: string;
  nature: string;
  isLocked?: boolean;
  children?: IAccountNode[];
}

export const CHART_OF_ACCOUNTS: IAccountNode[] = [
  {
    code: '111',
    name: 'Tiền mặt',
    nature: 'Dư Nợ',
    children: [
      { code: '1111', name: 'Tiền Việt Nam', nature: 'Dư Nợ' },
      { code: '1112', name: 'Ngoại tệ', nature: 'Dư Nợ' },
    ],
  },
  {
    code: '112',
    name: 'Tiền gửi ngân hàng',
    nature: 'Dư Nợ',
    children: [
      { code: '1121', name: 'Tiền Việt Nam', nature: 'Dư Nợ' },
      { code: '1122', name: 'Ngoại tệ', nature: 'Dư Nợ', isLocked: true },
    ],
  },
  { code: '131', name: 'Phải thu của khách hàng', nature: 'Lưỡng tính' },
  { code: '331', name: 'Phải trả cho người bán', nature: 'Lưỡng tính' },
];

export const SIDEBAR_SECTIONS: ISidebarSection[] = [
  { id: 'pinned', title: 'Hay dùng', items: [], emptyText: 'Ghim các chức năng hay dùng tại đây' },
  {
    id: 'modules',
    title: 'Phân hệ',
    items: [
      { id: 'home', label: 'Tổng quan', href: '#home', icon: HomeIcon },
      { id: 'approval', label: 'Đề nghị & duyệt', href: '#approval', icon: FileCheckIcon },
      { id: 'cash', label: 'Tiền mặt', href: '#cash', icon: BanknoteIcon },
      { id: 'bank', label: 'Tiền gửi', href: '#bank', icon: LandmarkIcon },
      { id: 'purchase', label: 'Mua hàng', href: '#purchase', icon: ShoppingBagIcon },
      { id: 'sales', label: 'Bán hàng', href: '#sales', icon: ReceiptIcon },
      { id: 'tools', label: 'Công cụ dụng cụ', href: '#tools', icon: WrenchIcon },
      { id: 'assets', label: 'Tài sản cố định', href: '#assets', icon: BuildingIcon },
      { id: 'payroll', label: 'Tiền lương', href: '#payroll', icon: UsersIcon },
      { id: 'tax', label: 'Thuế', href: '#tax', icon: PercentIcon },
      { id: 'ledger', label: 'Tổng hợp', href: '#ledger', icon: BookIcon },
      { id: 'reports', label: 'Báo cáo', href: '#reports', icon: BarChartIcon },
      { id: 'catalogs', label: 'Danh mục', href: '#catalogs', icon: ListIcon },
      { id: 'system', label: 'Hệ thống', href: '#system', icon: SettingsIcon },
    ],
  },
];
