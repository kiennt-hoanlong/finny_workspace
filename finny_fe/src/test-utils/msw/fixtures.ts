import {
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  EProductStatus,
  EUserRole,
} from '@finny/shared';

import type {
  IBank,
  IPartner,
  IPartnerBankAccount,
  IPartnerDuplicateGroup,
  IPartnerGroup,
  IProduct,
  IWorkingCompany,
} from '@finny/shared';

import type { TAuthUser } from '@/features/auth';
import type { IPaginatedResponse } from '@/lib';

export const productFixture: IProduct = {
  id: 'p-1',
  name: 'Sample product 1',
  price: 10,
  status: EProductStatus.Active,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const productPageFixture: IPaginatedResponse<IProduct> = {
  items: [productFixture, { ...productFixture, id: 'p-2', name: 'Sample product 2' }],
  meta: { page: 1, limit: 5, total: 2, totalPages: 1 },
};

export const partnerGroupFixture: IPartnerGroup = {
  id: 'pg-1',
  code: 'VPP',
  name: 'Office supplies',
  isActive: true,
  partnerCount: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const partnerGroupPageFixture: IPaginatedResponse<IPartnerGroup> = {
  items: [partnerGroupFixture],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

/** A supplier in one group: the shape `GET /partners/:id` answers with. */
export const partnerFixture: IPartner = {
  id: 'pt-1',
  code: 'NCC0001',
  name: 'An Phat Paper Co., Ltd',
  shortName: null,
  aliases: [],
  kind: EPartnerKind.Organization,
  isCustomer: false,
  isSupplier: true,
  taxCode: '0101234567',
  address: null,
  phone: null,
  email: null,
  contactName: null,
  receivableCreditDays: null,
  payableCreditDays: null,
  note: null,
  status: EPartnerStatus.Active,
  source: EPartnerSource.Manual,
  internalCompany: null,
  mergedInto: null,
  groups: [{ id: partnerGroupFixture.id, code: partnerGroupFixture.code, name: 'Office supplies' }],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const partnerPageFixture: IPaginatedResponse<IPartner> = {
  items: [
    partnerFixture,
    {
      ...partnerFixture,
      id: 'pt-2',
      code: 'KH0001',
      name: 'Binh Minh Trading',
      isCustomer: true,
      isSupplier: false,
      taxCode: null,
      groups: [],
    },
  ],
  meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
};

/** `partnerFixture` entered a second time under another code, with the same tax code. */
export const partnerDuplicatePageFixture: IPaginatedResponse<IPartnerDuplicateGroup> = {
  items: [
    {
      taxCode: '0101234567',
      partners: [
        partnerFixture,
        { ...partnerFixture, id: 'pt-3', code: 'NCC0007', name: 'An Phat Paper', groups: [] },
      ],
    },
  ],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

export const bankFixture: IBank = {
  id: 'bk-1',
  code: 'VCB',
  name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
  shortName: 'Vietcombank',
  swiftCode: 'BFTVVNVX',
};

/** The default account of `partnerFixture`, as `GET /partners/:id/bank-accounts` lists it. */
export const partnerBankAccountFixture: IPartnerBankAccount = {
  id: 'pba-1',
  bank: bankFixture,
  accountNo: '0011004567890',
  accountHolder: 'An Phat Paper Co., Ltd',
  branch: null,
  isDefault: true,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const hoanLongFixture: IWorkingCompany = {
  id: 'c-1',
  code: 'HL',
  name: 'Hoàn Long',
  isActive: true,
};

export const mindraFixture: IWorkingCompany = {
  id: 'c-2',
  code: 'MDR',
  name: 'Mindra',
  isActive: true,
};

export const sessionUserFixture: TAuthUser = {
  id: 'u-1',
  name: 'Demo User',
  email: 'demo@example.com',
  role: EUserRole.User,
  activeCompany: hoanLongFixture,
  mustChangePassword: false,
  permissions: [],
};
