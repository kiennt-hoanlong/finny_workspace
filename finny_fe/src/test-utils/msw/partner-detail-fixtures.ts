import {
  EFileRecordKind,
  EPartnerAliasSource,
  EPartnerCodeChangeStatus,
  EPartnerDuplicateSignal,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerMergeSuggestionOrigin,
  EPartnerSource,
  ERecordFileCategory,
} from '@finny/shared';

import { partnerMergeSuggestionFixture } from './partner-merge-fixtures';

import type {
  IPartnerAlias,
  IPartnerAttachment,
  IPartnerCodeChangeSummary,
  IPartnerHistoryChange,
  IPartnerHistoryEntry,
  IPartnerMerge,
  IPartnerMergeSnapshot,
  IPartnerOldCode,
  IPartnerProvenance,
  IUploadedPartnerFile,
  IUserRef,
} from '@finny/shared';

const chiefAccountant: IUserRef = { id: 'u-ktt', name: 'Kế toán trưởng' };
const accountant: IUserRef = { id: 'u-kt', name: 'Kế toán viên' };

/** "Tên gọi khác", newest first: a name of each source (UC 4.3 step 5). */
export const partnerAliasFixtures: IPartnerAlias[] = [
  {
    id: 'pal-3',
    name: 'Cty Minh An',
    source: EPartnerAliasSource.Merged,
    createdBy: chiefAccountant,
    createdAt: '2027-01-12T03:00:00.000Z',
  },
  {
    id: 'pal-2',
    name: 'Cty Thiết bị An Phú',
    source: EPartnerAliasSource.Used,
    createdBy: accountant,
    createdAt: '2027-01-08T07:15:00.000Z',
  },
  {
    id: 'pal-1',
    name: 'Công ty Vật tư Minh An',
    source: EPartnerAliasSource.Renamed,
    createdBy: chiefAccountant,
    createdAt: '2027-01-06T01:05:00.000Z',
  },
];

/** A partner an import added, found by the code it had and by the one merged into it. */
export const partnerProvenanceFixture: IPartnerProvenance = {
  importedFrom: {
    id: 'pi-7',
    name: 'DanhBaDoiTac-MISA.xlsx',
    createdAt: '2027-01-05T02:20:00.000Z',
  },
  oldCodes: [
    { code: 'DT00126', codeChangeId: 'pcc-20', mergedPartner: null },
    {
      code: 'DT00131',
      codeChangeId: null,
      mergedPartner: { id: 'pt-131', code: 'DT00131', name: 'Cty Minh An' },
    },
  ],
};

/** The code of an Excel row "Dùng đối tác này" was chosen for: it leads nowhere (UC 4.3 step 7). */
export const partnerImportedCodeFixture: IPartnerOldCode = {
  code: 'DT00131',
  codeChangeId: null,
  mergedPartner: null,
};

/** "Yêu cầu đổi mã" of a partner, newest first: one waits, one took effect. */
export const partnerCodeChangeSummaryFixtures: IPartnerCodeChangeSummary[] = [
  {
    id: 'pcc-21',
    oldCode: 'DT00125',
    newCode: 'DT00200',
    submittedBy: accountant,
    submittedAt: '2027-01-14T02:00:00.000Z',
    status: EPartnerCodeChangeStatus.Pending,
  },
  {
    id: 'pcc-20',
    oldCode: 'DT00126',
    newCode: 'DT00125',
    submittedBy: chiefAccountant,
    submittedAt: '2027-01-10T04:30:00.000Z',
    status: EPartnerCodeChangeStatus.Approved,
  },
];

const ctyMinhAn = partnerMergeSuggestionFixture.first.partner;
const vatTuMinhAn = { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' };

/**
 * "Lịch sử gộp" of DT00125, newest first: the merge drawn (Figma 3426:1085199), then one of a pair a
 * user put together that shared nothing, whose identities differed.
 */
export const partnerMergeFixtures: IPartnerMerge[] = [
  {
    id: 'pms-1',
    mergedAt: '2027-01-12T03:00:00.000Z',
    merged: { id: ctyMinhAn.id, code: ctyMinhAn.code, name: ctyMinhAn.name },
    kept: vatTuMinhAn,
    signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
    sharesInternalCompany: false,
    origin: EPartnerMergeSuggestionOrigin.SystemScan,
    confirmedBy: chiefAccountant,
    verificationNote: null,
    movedVoucherCount: 2,
  },
  {
    id: 'pms-0',
    mergedAt: '2027-01-09T07:30:00.000Z',
    merged: { id: 'pt-119', code: 'DT00119', name: 'Vật tư MA' },
    kept: vatTuMinhAn,
    signals: [],
    sharesInternalCompany: false,
    origin: EPartnerMergeSuggestionOrigin.UserSuggested,
    confirmedBy: accountant,
    verificationNote: 'Đã gọi điện xác minh hai mã là một công ty',
    movedVoucherCount: 0,
  },
];

/** "Xem bản chụp" of the merge drawn (Figma 3426:1090778). */
export const partnerMergeSnapshotFixture: IPartnerMergeSnapshot = {
  partner: ctyMinhAn,
  bankAccounts: [],
  vouchers: [
    {
      id: 'je-21',
      voucherType: 'Phiếu kế toán',
      number: 'BT-2027-00021',
      postingDate: '2027-01-11',
      amount: 20_000_000,
      companyName: 'Hoàn Long',
    },
    {
      id: 'je-22',
      voucherType: null,
      number: null,
      postingDate: '2027-01-11',
      amount: 24_000_000,
      companyName: 'Hoàn Long',
    },
  ],
  unlistedVoucherCount: 0,
};

/** A field that changed. */
export const composePartnerHistoryChange = (
  field: EPartnerHistoryField,
  before: IPartnerHistoryChange['before'],
  after: IPartnerHistoryChange['after'],
): IPartnerHistoryChange => ({ field, before, after });

/** A row of "Lịch sử thay đổi" of a partner: an edit of the partner unless `overrides` says so. */
export const composePartnerHistoryEntry = (
  overrides: Partial<IPartnerHistoryEntry> = {},
): IPartnerHistoryEntry => ({
  id: '1-0',
  occurredAt: '2027-01-12T03:00:00.000Z',
  actorName: chiefAccountant.name,
  act: EPartnerHistoryAct.Update,
  subject: EPartnerHistorySubject.Partner,
  subjectName: null,
  companyName: null,
  importName: null,
  changes: [],
  ...overrides,
});

/** The history of a partner, a row of each kind, newest first (design 4.3). */
export const partnerHistoryFixtures: IPartnerHistoryEntry[] = [
  composePartnerHistoryEntry({
    id: '9-0',
    act: EPartnerHistoryAct.Merge,
    changes: [
      composePartnerHistoryChange(EPartnerHistoryField.MergedPartner, null, 'DT00131 Cty Minh An'),
      composePartnerHistoryChange(
        EPartnerHistoryField.VerificationNote,
        null,
        'Đã gọi điện xác minh hai mã là một công ty',
      ),
    ],
  }),
  composePartnerHistoryEntry({
    id: '8-0',
    occurredAt: '2027-01-08T07:15:00.000Z',
    actorName: accountant.name,
    act: EPartnerHistoryAct.Create,
    subject: EPartnerHistorySubject.Alias,
    subjectName: 'Cty Thiết bị An Phú',
    changes: [composePartnerHistoryChange(EPartnerHistoryField.Alias, null, 'Cty Thiết bị An Phú')],
  }),
  composePartnerHistoryEntry({
    id: '7-0',
    occurredAt: '2027-01-07T02:30:00.000Z',
    subject: EPartnerHistorySubject.CompanySetting,
    companyName: 'Hoàn Long',
    changes: null,
  }),
  composePartnerHistoryEntry({
    id: '6-0',
    occurredAt: '2027-01-06T01:05:00.000Z',
    changes: [
      composePartnerHistoryChange(
        EPartnerHistoryField.Address,
        'Số 8 Láng Hạ, Hà Nội',
        'Số 12 Láng Hạ, Hà Nội',
      ),
      composePartnerHistoryChange(EPartnerHistoryField.DefaultPayableCreditDays, null, '45'),
    ],
  }),
  composePartnerHistoryEntry({
    id: '5-0',
    occurredAt: '2027-01-05T02:20:00.000Z',
    actorName: null,
    act: EPartnerHistoryAct.Create,
    importName: 'DanhBaDoiTac-MISA.xlsx',
    changes: [
      composePartnerHistoryChange(EPartnerHistoryField.Code, null, 'DT00125'),
      composePartnerHistoryChange(EPartnerHistoryField.Source, null, EPartnerSource.Excel),
    ],
  }),
];

/**
 * "Tệp đính kèm" as FIN-21 draws it (Figma 3358:120589): a contract other records hold too, and a
 * licence with nothing said of it.
 */
export const partnerAttachmentFixtures: IPartnerAttachment[] = [
  {
    id: 'pat-1',
    fileName: 'HopDongKhung-MinhAn.pdf',
    sizeBytes: 1_258_291,
    category: ERecordFileCategory.Contract,
    note: 'Hợp đồng khung mua vật tư năm 2027',
    uploadedBy: chiefAccountant,
    uploadedAt: '2027-01-05T02:20:00.000Z',
    recordCount: 3,
    updatedAt: '2027-01-05T02:20:00.000Z',
  },
  {
    id: 'pat-2',
    fileName: 'DanhSachLienHe.xlsx',
    sizeBytes: 430_080,
    category: null,
    note: null,
    uploadedBy: accountant,
    uploadedAt: '2027-01-06T08:00:00.000Z',
    recordCount: 1,
    updatedAt: '2027-01-06T08:00:00.000Z',
  },
];

/** What `POST /partners/attachments/upload` answers for a file the store did not have. */
export const uploadedPartnerFileFixture: IUploadedPartnerFile = {
  storedFileId: 'f-new',
  fileName: 'GiayPhepKD-MinhAn.pdf',
  byteSize: 420,
  duplicateOf: null,
};

/** The same, for a file of the content of one an entry holds (FIN-21 UC-05 A2). */
export const duplicatePartnerFileFixture: IUploadedPartnerFile = {
  ...uploadedPartnerFileFixture,
  duplicateOf: {
    storedFileId: 'f-old',
    fileName: 'HD-0001234.pdf',
    uploadedAt: '2027-01-06T01:12:00.000Z',
    records: [
      {
        kind: EFileRecordKind.JournalEntry,
        id: 'je-12',
        number: 'BT-2027-00012',
        postingDate: '2027-01-06',
        companyName: 'Hoàn Long',
      },
    ],
  },
};
