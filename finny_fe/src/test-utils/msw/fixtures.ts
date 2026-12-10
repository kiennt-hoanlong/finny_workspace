import {
  EPartnerDuplicateSignal,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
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
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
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

/**
 * The import of the worked example (FIN-03 examples-and-nfr, section 5): a file of 5 rows uploaded
 * on 05/01/2027 at 09:00 in Vietnam. Row 1 is given DT00126, row 2 keeps DT00127, row 3 has no
 * name, row 4 has the code of DT00125, row 5 waits for a choice beside DT00125.
 */
export const partnerImportFixture: IPartnerImport = {
  id: 'pi-1',
  source: EPartnerImportSource.Excel,
  fileName: 'DanhBaDoiTac-MISA.xlsx',
  externalSystem: null,
  createdAt: '2027-01-05T02:00:00.000Z',
  createdBy: { id: 'u-1', name: 'Kế toán trưởng' },
  status: EPartnerImportStatus.Completed,
  totalRows: 5,
  importedCount: 2,
  errorCount: 1,
  skippedCount: 1,
  pendingCount: 1,
  failedAtRowNumber: null,
  hasSourceFile: false,
};

/** UC 4.6 3a: an import that stopped at row 3 of 8. */
export const partnerImportFailedFixture: IPartnerImport = {
  ...partnerImportFixture,
  id: 'pi-2',
  fileName: 'DanhBa-bo-sung-2028.xlsx',
  createdAt: '2027-01-06T03:30:00.000Z',
  status: EPartnerImportStatus.Failed,
  totalRows: 8,
  importedCount: 2,
  errorCount: 0,
  skippedCount: 0,
  pendingCount: 0,
  failedAtRowNumber: 3,
};

export const partnerImportPageFixture: IPaginatedResponse<IPartnerImport> = {
  items: [partnerImportFixture],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

/** Row 1 of the example: no code in the file, so the partner was given DT00126. */
export const partnerImportAssignedRowFixture: IPartnerImportRow = {
  id: 'pir-1',
  importId: partnerImportFixture.id,
  rowNumber: 1,
  result: EPartnerImportRowResult.Imported,
  reason: null,
  cells: {
    [EPartnerImportColumn.Name]: 'Công ty CP In Hoa Sen',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.TaxCode]: '0108765432',
    [EPartnerImportColumn.IsCustomer]: 'x',
  },
  partner: { id: 'pt-126', code: 'DT00126', name: 'Công ty CP In Hoa Sen' },
  isCodeAssigned: true,
  suggestions: [],
};

/** Row 3 of the example: the name is missing. */
export const partnerImportErrorRowFixture: IPartnerImportRow = {
  id: 'pir-3',
  importId: partnerImportFixture.id,
  rowNumber: 3,
  result: EPartnerImportRowResult.Error,
  reason: {
    code: EPartnerImportRowReason.Required,
    column: EPartnerImportColumn.Name,
    value: null,
  },
  cells: {
    [EPartnerImportColumn.Code]: 'DT00128',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.IsSupplier]: 'x',
  },
  partner: null,
  isCodeAssigned: false,
  suggestions: [],
};

/** Row 4 of the example: DT00125 is already in the directory. */
export const partnerImportSkippedRowFixture: IPartnerImportRow = {
  ...partnerImportErrorRowFixture,
  id: 'pir-4',
  rowNumber: 4,
  result: EPartnerImportRowResult.Skipped,
  reason: { code: EPartnerImportRowReason.CodeExists, column: null, value: null },
  cells: {
    [EPartnerImportColumn.Code]: 'DT00125',
    [EPartnerImportColumn.Name]: 'Minh An',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.IsSupplier]: 'x',
  },
};

/** Row 5 of the example: the tax code of DT00125, and a name close to its name. */
export const partnerImportPendingRowFixture: IPartnerImportRow = {
  ...partnerImportErrorRowFixture,
  id: 'pir-5',
  rowNumber: 5,
  result: EPartnerImportRowResult.Pending,
  reason: { code: EPartnerImportRowReason.DuplicateSuggested, column: null, value: null },
  cells: {
    [EPartnerImportColumn.Code]: 'DT00131',
    [EPartnerImportColumn.Name]: 'Cty Minh An',
    [EPartnerImportColumn.Kind]: 'Tổ chức',
    [EPartnerImportColumn.TaxCode]: '0101234567',
    [EPartnerImportColumn.IsSupplier]: 'x',
  },
  suggestions: [
    {
      partner: {
        id: 'pt-125',
        code: 'DT00125',
        name: 'Công ty TNHH Vật tư Minh An',
        taxCode: '0101234567',
        address: '12 Láng Hạ, Đống Đa, Hà Nội',
        status: EPartnerStatus.Active,
        isInternal: false,
      },
      signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
      matchedMerged: null,
    },
  ],
};

/** What `GET /partner-imports/:id/rows` lists of the example: rows 3, 4 and 5. */
export const partnerImportRowPageFixture: IPaginatedResponse<IPartnerImportRow> = {
  items: [
    partnerImportErrorRowFixture,
    partnerImportSkippedRowFixture,
    partnerImportPendingRowFixture,
  ],
  meta: { page: 1, limit: 20, total: 3, totalPages: 1 },
};

export const partnerImportAssignedCodePageFixture: IPaginatedResponse<IPartnerImportRow> = {
  items: [partnerImportAssignedRowFixture],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

/** The "Dòng chờ chọn" tab after the example's import. */
export const partnerImportPendingRowPageFixture: IPaginatedResponse<IPartnerImportPendingRow> = {
  items: [
    {
      ...partnerImportPendingRowFixture,
      import: {
        id: partnerImportFixture.id,
        source: partnerImportFixture.source,
        fileName: partnerImportFixture.fileName,
        externalSystem: null,
        createdAt: partnerImportFixture.createdAt,
      },
    },
  ],
  meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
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
