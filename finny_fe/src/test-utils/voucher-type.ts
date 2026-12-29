import { ECatalogStatus, ENumberResetCycle, ERetentionPeriod } from '@finny/shared';

import type { IVoucherAttachmentRule, IVoucherType, IVoucherTypeDetail } from '@finny/shared';

/** A voucher type for tests: Phiếu chi (PC), 10 năm, used directly for posting, used already. */
export const makeVoucherType = (overrides: Partial<IVoucherType> = {}): IVoucherType => ({
  id: 'vt-pc',
  code: 'PC',
  name: 'Phiếu chi',
  defaultPrefix: 'PC',
  suggestedPattern: '{PREFIX}-{YYYY}-{SEQ}',
  suggestedSeqLength: 5,
  defaultResetCycle: ENumberResetCycle.Yearly,
  moduleCode: null,
  tt99FormNo: '02-TT',
  isCustomForm: false,
  retention: ERetentionPeriod.TenYears,
  isDirectPosting: true,
  isSystem: false,
  status: ECatalogStatus.Active,
  attachmentRequired: true,
  isUsed: true,
  hasDocuments: true,
  updatedAt: '2027-01-04T02:00:00.000Z',
  ...overrides,
});

/** The shared attachment rule of a type: "Cần đính kèm" on (4.10 bước 3). */
export const makeAttachmentRule = (
  overrides: Partial<IVoucherAttachmentRule> = {},
): IVoucherAttachmentRule => ({
  id: 'rule-shared',
  company: null,
  attachmentRequired: true,
  note: null,
  requiredSince: '2026-12-01',
  updatedAt: '2027-01-05T02:00:00.000Z',
  ...overrides,
});

export const makeVoucherTypeDetail = (
  overrides: Partial<IVoucherTypeDetail> = {},
): IVoucherTypeDetail => ({
  ...makeVoucherType(),
  attachmentRules: [makeAttachmentRule()],
  ...overrides,
});
