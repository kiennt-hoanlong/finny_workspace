import {
  COMPANY_CURRENCY,
  EAccountingRegime,
  EAccountDueDateSource,
  EAccountTermSplit,
  EAccountType,
  EApiErrorCode,
  EBalanceNature,
  ECashSourceKind,
  ECatalogStatus,
  EAssignBlock,
  EAuditModule,
  ECompanyRole,
  EHardLock,
  EPermissionAction,
  ERoleOptionBlock,
  ICompanyRoles,
  IRoleConflict,
  IRoleMatrix,
  ISessionAccess,
  ROLE_CONFLICT_CODES,
  ECompanyStatus,
  EDepartmentStaffIssue,
  EDepartmentStatus,
  EFileRecordKind,
  ELastHolderKind,
  ELockStatus,
  ELoginNotice,
  EManualControlLevel,
  EPartnerAliasSource,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPartnerDuplicateSignal,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerIdentityField,
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerImportSource,
  EPartnerImportStatus,
  EPartnerKind,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerRole,
  EPartnerRoleHold,
  EPartnerSearchMatchField,
  EPartnerSource,
  EPartnerStatus,
  EPayrollRequestKind,
  EReconciliationRunKind,
  ERecordHistoryChange,
  ERecordHistoryField,
  ERecordFileCategory,
  EUserAccountStatus,
  EUserRole,
  EUserStandingKind,
  IAccountExport,
  IAccountingLookups,
  IAccountingOverview,
  IAccountingPeriodListItem,
  EPeriodLockAction,
  ELedgerCheckType,
  EPeriodLedgerCheckOutcome,
  EPeriodLockConditionCode,
  EPeriodReopenOutcome,
  IPeriodLedgerCheckResult,
  IPeriodLockEventView,
  IPeriodLockPreview,
  IPeriodReopenResult,
  IAccountRaisePreview,
  IAccountView,
  IApiErrorResponse,
  IApiFieldError,
  IBank,
  IBookFilterLookups,
  ICodedRef,
  ICompanyCreateOptions,
  ICompanyDeactivationPreview,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListItem,
  ICreatedUser,
  ICreatePartnerMergeSuggestionResult,
  IDepartment,
  IDepartmentFormOptions,
  IDepartmentTree,
  IEmployeeLookup,
  IFiscalYearDefaults,
  IFiscalYearFile,
  IFiscalYearDetail,
  ILoginResult,
  IPaginationMeta,
  IPartner,
  IPendingApprovalRow,
  IPartnerAlias,
  TFileRecord,
  IUploadedPartnerFile,
  IPartnerAttachment,
  IFileRecords,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerCodeChangePreview,
  IPartnerCodeChangeSummary,
  IPartnerDuplicateSuggestion,
  IPartnerGroup,
  IPartnerHistoryEntry,
  IPartnerImport,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  IPartnerListItem,
  IPartnerMerge,
  IPartnerMergeSnapshot,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionSummary,
  IPartnerProvenance,
  IPartnerOldBalance,
  IPartnerRoleHold,
  IPartnerSaveMergeSuggestion,
  IPartnerSearchMatch,
  IPartnerUsage,
  IPartnerWithSavedAlias,
  IRecordHistoryEntry,
  IResolvedPartnerImportRow,
  ISavedPartner,
  ISavedPartnerBankAccount,
  ISessionReviewFilters,
  ITemporaryPasswordIssue,
  ITokenPair,
  IUploadedStoredFile,
  IUser,
  IUserDetail,
  IUserListFilters,
  IUserListItem,
  IUserLockResult,
  IUserRef,
  IWorkingCompany,
  PARTNER_BANK_ACCOUNT_NO_PATTERN,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  SWIFT_CODE_PATTERN,
  TSessionUser,
} from '@finny/shared';
import { z } from 'zod';

/**
 * What the suite reads from responses, checked at run time against the contract in @finny/shared:
 * a field renamed on one side only fails here, not in the frontend.
 */
export const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<ITokenPair>;

export const userSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: z.enum([EUserRole.User, EUserRole.Admin]),
  emailVerifiedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IUser>;

export const workingCompanySchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  isActive: z.boolean(),
}) satisfies z.ZodType<IWorkingCompany>;

export const sessionUserSchema = userSchema.extend({
  activeCompany: workingCompanySchema.nullable(),
  mustChangePassword: z.boolean(),
  permissions: z.array(z.string()),
  rootPermissions: z.array(z.string()),
  isAdministrator: z.boolean(),
  isActiveDirector: z.boolean(),
  hasResigned: z.boolean(),
}) satisfies z.ZodType<TSessionUser>;

export const sessionAccessSchema = z.strictObject({
  activeCompanyId: z.uuid().nullable(),
  permissions: z.array(z.string()),
  rootPermissions: z.array(z.string()),
  isAdministrator: z.boolean(),
  isActiveDirector: z.boolean(),
}) satisfies z.ZodType<ISessionAccess>;

export const loginResultSchema = tokenPairSchema.extend({
  user: sessionUserSchema,
  notice: z
    .strictObject({ code: z.enum(ELoginNotice), defaultCompanyName: z.string().nullable() })
    .nullable(),
}) satisfies z.ZodType<ILoginResult>;

/** `meta` of a page, next to `data` in the body. */
export const pageMetaSchema = z.strictObject({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
}) satisfies z.ZodType<IPaginationMeta>;

export const codedRefSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICodedRef>;

const partnerSaveMergeSuggestionSchema = z.strictObject({
  id: z.uuid(),
  other: codedRefSchema,
}) satisfies z.ZodType<IPartnerSaveMergeSuggestion>;

export const partnerSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  aliases: z.array(z.string()),
  kind: z.enum([EPartnerKind.Organization, EPartnerKind.Individual]),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  isForeign: z.boolean(),
  taxCode: z.string().nullable(),
  identityNo: z.string().nullable(),
  otherIdentityNos: z.array(z.string()),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.email().nullable(),
  contactName: z.string().nullable(),
  receivableCreditDays: z.number().int().nonnegative().nullable(),
  payableCreditDays: z.number().int().nonnegative().nullable(),
  note: z.string().nullable(),
  status: z.enum([EPartnerStatus.Active, EPartnerStatus.Inactive, EPartnerStatus.Merged]),
  source: z.enum(EPartnerSource),
  internalCompany: codedRefSchema.nullable(),
  mergedInto: codedRefSchema.nullable(),
  groups: z.array(codedRefSchema),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /** Only in the answer of a create or an edit: `savedPartnerSchema` requires it. */
  createdMergeSuggestions: z.array(partnerSaveMergeSuggestionSchema).optional(),
}) satisfies z.ZodType<IPartner>;

/** What `POST /partners` and `PATCH /partners/:id` answer. */
export const savedPartnerSchema = partnerSchema.extend({
  createdMergeSuggestions: z.array(partnerSaveMergeSuggestionSchema),
}) satisfies z.ZodType<ISavedPartner>;

/** What `POST /partners/:id/aliases` answers. */
export const partnerWithSavedAliasSchema = partnerSchema.extend({
  savedAlias: z.string().nullable(),
}) satisfies z.ZodType<IPartnerWithSavedAlias>;

const partnerSearchMatchSchema = z.strictObject({
  field: z.enum(EPartnerSearchMatchField),
  value: z.string(),
  bankName: z.string().nullable(),
}) satisfies z.ZodType<IPartnerSearchMatch>;

/** A row of `GET /partners`: the partner, and why a search found it. */
export const partnerListItemSchema = partnerSchema.extend({
  searchMatches: z.array(partnerSearchMatchSchema),
}) satisfies z.ZodType<IPartnerListItem>;

export const partnerGroupSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  isActive: z.boolean(),
  partnerCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartnerGroup>;

export const bankSchema = z.strictObject({
  id: z.uuid(),
  code: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  swiftCode: z
    .string()
    .regex(/^[A-Z0-9]{8}([A-Z0-9]{3})?$/)
    .nullable(),
}) satisfies z.ZodType<IBank>;

export const partnerBankAccountSchema = z.strictObject({
  id: z.uuid(),
  bank: bankSchema,
  foreignBank: z
    .strictObject({ name: z.string().min(1), swiftCode: z.string().regex(SWIFT_CODE_PATTERN) })
    .nullable(),
  // The account of a person comes back masked but for its last 4 characters, and whole when it has no
  // more than 4 (QT-34 a, FIN-01 QT-21a a).
  accountNo: z.union([
    z.string().regex(PARTNER_BANK_ACCOUNT_NO_PATTERN),
    z.string().regex(/^(\*{1,30}[A-Z0-9]{4}|\*{1,4})$/),
  ]),
  accountHolder: z.string().nullable(),
  branch: z.string().nullable(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartnerBankAccount>;

/** What `POST` and `PATCH /partners/:id/bank-accounts` answer. */
export const savedPartnerBankAccountSchema = partnerBankAccountSchema.extend({
  hasPostedEntry: z.boolean(),
}) satisfies z.ZodType<ISavedPartnerBankAccount>;

const userRefSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
}) satisfies z.ZodType<IUserRef>;

const mergeSuggestionStatusSchema = z.enum([
  EPartnerMergeSuggestionStatus.Pending,
  EPartnerMergeSuggestionStatus.Merged,
  EPartnerMergeSuggestionStatus.Rejected,
]);

const mergeSuggestionSummaryFields = {
  id: z.uuid(),
  signals: z.array(z.enum(EPartnerDuplicateSignal)),
  sharesInternalCompany: z.boolean(),
  origin: z.enum(EPartnerMergeSuggestionOrigin),
  createdBy: userRefSchema.nullable(),
  createdAt: z.iso.datetime(),
  status: mergeSuggestionStatusSchema,
};

export const partnerMergeSuggestionSummarySchema = z.strictObject({
  ...mergeSuggestionSummaryFields,
  first: codedRefSchema.extend({ status: partnerSchema.shape.status }),
  second: codedRefSchema.extend({ status: partnerSchema.shape.status }),
}) satisfies z.ZodType<IPartnerMergeSuggestionSummary>;

export const partnerCompanyBalanceSchema = z.strictObject({
  company: codedRefSchema.nullable(),
  hasBalance: z.boolean().nullable(),
  receivable: z.number().nullable(),
  payable: z.number().nullable(),
  unpostedVoucherCount: z.number().int().nullable(),
});

const mergeSideSchema = z.strictObject({
  partner: partnerSchema,
  bankAccounts: z.array(partnerBankAccountSchema),
  balances: z.array(partnerCompanyBalanceSchema),
  ifMerged: z.strictObject({
    unpostedVouchers: z.array(
      z.strictObject({ voucherType: z.string().nullable(), count: z.number() }),
    ),
    postedVoucherCount: z.number().int().nonnegative(),
    aliasesAdded: z.array(z.string()),
  }),
});

export const partnerMergeSuggestionSchema = z.strictObject({
  ...mergeSuggestionSummaryFields,
  first: mergeSideSchema,
  second: mergeSideSchema,
  suggestedKeepId: z.uuid(),
  identityMismatches: z.array(z.enum(EPartnerIdentityField)),
  isBlockedByInternalCompany: z.boolean(),
  decision: z
    .strictObject({
      decidedBy: userRefSchema.nullable(),
      decidedAt: z.iso.datetime(),
      rejectReason: z.string().nullable(),
      mergedElsewhereInto: codedRefSchema.nullable(),
      kept: codedRefSchema.nullable(),
      merged: codedRefSchema.nullable(),
      movedVoucherCount: z.number().int().nonnegative().nullable(),
      verificationNote: z.string().nullable(),
      misaCompanies: z.array(codedRefSchema),
    })
    .nullable(),
  viewer: z.strictObject({ canDecide: z.boolean() }),
}) satisfies z.ZodType<IPartnerMergeSuggestion>;

/** A row of "Lịch sử gộp" (UC 4.3 step 6). */
export const partnerMergeSchema = z.strictObject({
  id: z.uuid(),
  mergedAt: z.iso.datetime(),
  merged: codedRefSchema,
  kept: codedRefSchema,
  signals: z.array(z.enum(EPartnerDuplicateSignal)),
  sharesInternalCompany: z.boolean(),
  origin: z.enum(EPartnerMergeSuggestionOrigin),
  confirmedBy: userRefSchema.nullable(),
  verificationNote: z.string().nullable(),
  movedVoucherCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IPartnerMerge>;

export const partnerMergeSnapshotSchema = z.strictObject({
  partner: partnerSchema,
  bankAccounts: z.array(partnerBankAccountSchema),
  vouchers: z.array(
    z.strictObject({
      id: z.uuid(),
      voucherType: z.string().nullable(),
      number: z.string().nullable(),
      postingDate: z.iso.date(),
      amount: z.number(),
      companyName: z.string(),
    }),
  ),
  unlistedVoucherCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IPartnerMergeSnapshot>;

export const createPartnerMergeSuggestionResultSchema = z.strictObject({
  suggestion: partnerMergeSuggestionSchema,
  isExisting: z.boolean(),
}) satisfies z.ZodType<ICreatePartnerMergeSuggestionResult>;

/** One row of `GET /payroll-requests/pending-for-me`. */
export const pendingApprovalRowSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(EPayrollRequestKind),
  company: codedRefSchema.extend({ isActive: z.boolean() }),
  employee: codedRefSchema,
  submittedBy: z.string(),
  submittedAt: z.iso.datetime(),
  daysWaiting: z.number().int(),
  isMissingFile: z.boolean(),
}) satisfies z.ZodType<IPendingApprovalRow>;

const codeChangeCompanySchema = codedRefSchema.extend({ isActive: z.boolean() });

const codeChangeStepRoleSchema = z.enum(PARTNER_CODE_CHANGE_STEP_ROLES);

const codeChangeStepSchema = z.strictObject({
  role: codeChangeStepRoleSchema,
  company: codedRefSchema,
  status: z.enum(EPartnerCodeChangeStepStatus),
  skipReason: z.enum(EPartnerCodeChangeSkipReason).nullable(),
  decidedBy: userRefSchema.nullable(),
  decidedAt: z.iso.datetime().nullable(),
  rejectReason: z.string().nullable(),
});

export const partnerCodeChangeSchema = z.strictObject({
  id: z.uuid(),
  partner: codedRefSchema,
  oldCode: z.string(),
  newCode: z.string(),
  reason: z.string(),
  status: z.enum(EPartnerCodeChangeStatus),
  company: codeChangeCompanySchema,
  submittedBy: userRefSchema,
  submitterRoles: z.array(z.enum(ECompanyRole)),
  submittedAt: z.iso.datetime(),
  closedAt: z.iso.datetime().nullable(),
  steps: z.array(codeChangeStepSchema),
  mergedInto: codedRefSchema.nullable(),
  isPartnerDeleted: z.boolean(),
  misaCompanies: z.array(codedRefSchema),
  viewer: z.strictObject({
    canWithdraw: z.boolean(),
    decidableRole: codeChangeStepRoleSchema.nullable(),
    isKeptOffCeoStep: z.boolean(),
  }),
}) satisfies z.ZodType<IPartnerCodeChange>;

export const partnerCodeChangePreviewSchema = z.strictObject({
  company: codeChangeCompanySchema,
  steps: z.array(
    z.strictObject({
      role: codeChangeStepRoleSchema,
      company: codedRefSchema,
      skipReason: z.enum(EPartnerCodeChangeSkipReason).nullable(),
    }),
  ),
}) satisfies z.ZodType<IPartnerCodeChangePreview>;

const userRoleLabelSchema = z.strictObject({ role: z.enum(ECompanyRole), roleName: z.string() });

export const userListItemSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  departmentName: z.string().nullable(),
  roles: z.array(userRoleLabelSchema),
  lastLoginAt: z.iso.datetime().nullable(),
  temporaryPasswordUntil: z.iso.datetime().nullable(),
  status: z.enum(EUserAccountStatus),
}) satisfies z.ZodType<IUserListItem>;

export const userListFiltersSchema = z.strictObject({
  departments: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
  roles: z.array(userRoleLabelSchema),
}) satisfies z.ZodType<IUserListFilters>;

export const userDetailSchema = z.strictObject({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  defaultCompanyId: z.uuid().nullable(),
  selectableCompanies: z.array(workingCompanySchema),
  status: z.enum(EUserAccountStatus),
  lockedAt: z.iso.datetime().nullable(),
  lastLoginAt: z.iso.datetime().nullable(),
  departmentName: z.string().nullable(),
  jobTitle: z.string().nullable(),
  temporaryLocks: z.array(
    z.strictObject({
      ip: z.string(),
      lockedAt: z.iso.datetime(),
      lockedUntil: z.iso.datetime(),
      failedAttempts: z.number().int(),
    }),
  ),
  resignations: z.array(
    z.strictObject({
      employeeCode: z.string(),
      companyName: z.string(),
      resignationDate: z.iso.date(),
    }),
  ),
  updatedAt: z.iso.datetime(),
  isSelf: z.boolean(),
  openSessionCount: z.number().int().nonnegative(),
  roles: z.array(
    z.strictObject({
      companyId: z.uuid(),
      companyName: z.string(),
      role: z.enum(ECompanyRole),
      roleName: z.string(),
    }),
  ),
  actions: z.strictObject({
    canEdit: z.boolean(),
    canChangeEmail: z.boolean(),
    canReissuePassword: z.boolean(),
    canLock: z.boolean(),
    canUnlock: z.boolean(),
    isUnlockByDocumentOnly: z.boolean(),
    canRemoveTempLock: z.boolean(),
    canEmergencyLock: z.boolean(),
    canEndSessions: z.boolean(),
  }),
  isReportViewerWithoutEmployee: z.boolean(),
  lockBlockers: z.array(
    z.strictObject({ kind: z.enum(ELastHolderKind), companyNames: z.array(z.string()).min(1) }),
  ),
  lastAdministratorOf: z.array(z.string()),
}) satisfies z.ZodType<IUserDetail>;

export const temporaryPasswordIssueSchema = z.strictObject({
  email: z.string(),
  validUntil: z.iso.datetime(),
  isMailed: z.boolean(),
}) satisfies z.ZodType<ITemporaryPasswordIssue>;

export const createdUserSchema = temporaryPasswordIssueSchema.extend({
  id: z.uuid(),
  name: z.string(),
}) satisfies z.ZodType<ICreatedUser>;

export const userLockResultSchema = z.strictObject({
  endedSessionCount: z.number().int().nonnegative(),
  standings: z.array(
    z.strictObject({
      kind: z.enum(EUserStandingKind),
      companyId: z.uuid(),
      companyName: z.string(),
      departmentId: z.uuid().nullable(),
      departmentName: z.string().nullable(),
      cashSourceId: z.uuid().nullable(),
      cashSourceLabel: z.string().nullable(),
    }),
  ),
}) satisfies z.ZodType<IUserLockResult>;

/** The body of a `FIELDS_REJECTED` refusal: every broken field, with what its message names. */
export const fieldsRejectedSchema = z.looseObject({
  code: z.literal(EApiErrorCode.FieldsRejected),
  fieldErrors: z
    .array(
      z.strictObject({
        field: z.string(),
        code: z.enum(EApiErrorCode),
        mentions: z.array(z.string()),
      }) satisfies z.ZodType<IApiFieldError>,
    )
    .min(1),
});

/** The body of a refusal that names what its message quotes. */
export const mentionsSchema = z.looseObject({ code: z.string(), mentions: z.array(z.string()) });

/** A stop refused because of the people left in the department (UC 4.7, 5c). */
export const departmentStaffRefusalSchema = mentionsSchema.extend({
  details: z.array(
    z.discriminatedUnion('code', [
      z.strictObject({
        code: z.literal(EDepartmentStaffIssue.ActiveEmployees),
        count: z.number().int().positive(),
      }),
      z.strictObject({ code: z.literal(EDepartmentStaffIssue.Head) }),
    ]),
  ),
});

/** The refusal to take away a role a partner has something open under (FIN-03 UC 4.2 S3c). */
export const partnerRoleInUseSchema = z.looseObject({
  code: z.literal(EApiErrorCode.PartnerRoleInUse),
  details: z.array(
    z.strictObject({
      code: z.enum(EPartnerRoleHold),
      role: z.enum(EPartnerRole),
      companyName: z.string().nullable(),
      amount: z.number().positive().nullable(),
    }),
  ),
}) satisfies z.ZodType<{ details: IPartnerRoleHold[] }>;

export const partnerOldBalanceLeftSchema = z.looseObject({
  code: z.literal(EApiErrorCode.PartnerOldBalanceLeft),
  details: z.array(
    z.strictObject({ code: z.enum(EPartnerRole), from: z.string(), to: z.string() }),
  ),
}) satisfies z.ZodType<{ details: IPartnerOldBalance[] }>;

/** An error answer read only for its code: errors with nothing to name carry no `mentions`. */
export const errorCodeSchema = z.looseObject({ code: z.string() });

/** A ratio as answers show it: a percentage with two decimals and a dot (`92.00`). */
const ownershipRatioSchema = z
  .string()
  .regex(/^\d{1,3}\.\d{2}$/)
  .nullable();

export const companyListItemSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  taxCode: z.string().nullable(),
  parent: codedRefSchema.nullable(),
  ownershipRatio: ownershipRatioSchema,
  isDualRoleAllowed: z.boolean(),
  dualRoleHolderCount: z.number().int().nonnegative(),
  isEvidenceMissing: z.boolean(),
  status: z.enum(ECompanyStatus),
}) satisfies z.ZodType<ICompanyListItem>;

const personRefSchema = z.strictObject({ id: z.uuid(), name: z.string() });

export const companyDetailSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  taxCode: z.string().nullable(),
  address: z.string().nullable(),
  isRoot: z.boolean(),
  parent: codedRefSchema.nullable(),
  ownershipRatio: ownershipRatioSchema,
  currency: z.literal(COMPANY_CURRENCY),
  accountingRegime: z.enum(EAccountingRegime),
  chiefAccountant: personRefSchema.nullable(),
  legalRepresentative: personRefSchema.nullable(),
  isDualRoleAllowed: z.boolean(),
  dualRoleHolderCount: z.number().int().nonnegative(),
  status: z.enum(ECompanyStatus),
  evidences: z.array(
    z.strictObject({
      id: z.uuid(),
      fileName: z.string(),
      sizeBytes: z.number().int().positive(),
      uploadedAt: z.iso.datetime(),
      uploadedByName: z.string(),
      isCurrent: z.boolean(),
    }),
  ),
  updatedAt: z.iso.datetime(),
  actions: z.strictObject({
    canEdit: z.boolean(),
    canUploadEvidence: z.boolean(),
    canDeactivate: z.boolean(),
    canReactivate: z.boolean(),
  }),
}) satisfies z.ZodType<ICompanyDetail>;

const personOptionSchema = personRefSchema.extend({ isLocked: z.boolean() });

export const companyCreateOptionsSchema = z.strictObject({
  parentCompanies: z.array(codedRefSchema),
  legalRepresentatives: z.array(personOptionSchema),
}) satisfies z.ZodType<ICompanyCreateOptions>;

export const companyEditOptionsSchema = z.strictObject({
  parentCompanies: z.array(codedRefSchema),
  chiefAccountants: z.array(personOptionSchema),
  legalRepresentatives: z.array(personOptionSchema),
}) satisfies z.ZodType<ICompanyEditOptions>;

export const companyDeactivationPreviewSchema = z.strictObject({
  openSessionCount: z.number().int().nonnegative(),
  openPeriods: z.array(z.string().regex(/^\d{4}-\d{2}$/)),
}) satisfies z.ZodType<ICompanyDeactivationPreview>;

export const recordHistoryEntrySchema = z.strictObject({
  id: z.string(),
  occurredAt: z.iso.datetime(),
  actorName: z.string().nullable(),
  change: z.enum(ERecordHistoryChange),
  field: z.enum(ERecordHistoryField).nullable(),
  before: z.union([z.string(), z.boolean()]).nullable(),
  after: z.union([z.string(), z.boolean()]).nullable(),
  parentName: z.string().nullable(),
  followedCode: z.string().nullable(),
  companyName: z.string().nullable(),
  permissionCode: z.string().nullable(),
}) satisfies z.ZodType<IRecordHistoryEntry>;

/** The whole answer of a history route. */
export const recordHistoryPageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(recordHistoryEntrySchema),
  meta: pageMetaSchema,
});

/** A row of `GET /partners/:id/aliases`. */
export const partnerAliasSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  source: z.enum(EPartnerAliasSource),
  createdBy: userRefSchema,
  createdAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartnerAlias>;

const fileRecordSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal(EFileRecordKind.Partner),
    id: z.string(),
    code: z.string(),
    name: z.string(),
  }),
  z.strictObject({
    kind: z.literal(EFileRecordKind.JournalEntry),
    id: z.string(),
    number: z.string().nullable(),
    postingDate: z.iso.date(),
    companyName: z.string(),
  }),
]) satisfies z.ZodType<TFileRecord>;

export const fileRecordsSchema = z.strictObject({
  records: z.array(fileRecordSchema),
  hiddenCount: z.number(),
}) satisfies z.ZodType<IFileRecords>;

export const partnerAttachmentSchema = z.strictObject({
  id: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
  category: z.enum(ERecordFileCategory).nullable(),
  note: z.string().nullable(),
  uploadedBy: userRefSchema,
  uploadedAt: z.iso.datetime(),
  recordCount: z.number(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPartnerAttachment>;

export const uploadedPartnerFileSchema = z.strictObject({
  storedFileId: z.string(),
  fileName: z.string(),
  byteSize: z.number(),
  duplicateOf: z
    .strictObject({
      storedFileId: z.string(),
      fileName: z.string(),
      uploadedAt: z.iso.datetime(),
      records: z.array(fileRecordSchema),
    })
    .nullable(),
}) satisfies z.ZodType<IUploadedPartnerFile>;

export const partnerProvenanceSchema = z.strictObject({
  importedFrom: z
    .strictObject({ id: z.string(), name: z.string(), createdAt: z.iso.datetime() })
    .nullable(),
  oldCodes: z.array(
    z.strictObject({
      code: z.string(),
      codeChangeId: z.string().nullable(),
      mergedPartner: codedRefSchema.nullable(),
    }),
  ),
}) satisfies z.ZodType<IPartnerProvenance>;

export const partnerUsageSchema = z.strictObject({
  hasPostedEntry: z.boolean(),
}) satisfies z.ZodType<IPartnerUsage>;

/** A row of `GET /partners/:id/code-changes`. */
export const partnerCodeChangeSummarySchema = z.strictObject({
  id: z.string(),
  oldCode: z.string(),
  newCode: z.string(),
  submittedBy: userRefSchema,
  submittedAt: z.iso.datetime(),
  status: z.enum(EPartnerCodeChangeStatus),
}) satisfies z.ZodType<IPartnerCodeChangeSummary>;

const partnerHistoryValueSchema = z.union([z.string(), z.boolean()]).nullable();

export const partnerHistoryEntrySchema = z.strictObject({
  id: z.string(),
  occurredAt: z.iso.datetime(),
  actorName: z.string().nullable(),
  act: z.enum(EPartnerHistoryAct),
  subject: z.enum(EPartnerHistorySubject),
  subjectName: z.string().nullable(),
  companyName: z.string().nullable(),
  importName: z.string().nullable(),
  changes: z
    .array(
      z.strictObject({
        field: z.enum(EPartnerHistoryField),
        before: partnerHistoryValueSchema,
        after: partnerHistoryValueSchema,
      }),
    )
    .nullable(),
}) satisfies z.ZodType<IPartnerHistoryEntry>;

/** The whole answer of `GET /partners/:id/history`. */
export const partnerHistoryPageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(partnerHistoryEntrySchema),
  meta: pageMetaSchema,
});

export const departmentSchema = z.strictObject({
  /** Only in the answer of a save (3e). */
  isHeadWithoutRoleReported: z.boolean().optional(),
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  parentId: z.uuid().nullable(),
  head: z.strictObject({ employeeId: z.uuid(), name: z.string() }).nullable(),
  status: z.enum(EDepartmentStatus),
  isHrDepartment: z.boolean(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IDepartment>;

export const departmentTreeSchema = z.strictObject({
  rows: z.array(
    departmentSchema.extend({
      depth: z.number().int().nonnegative(),
      activeEmployeeCount: z.number().int().nonnegative(),
      actions: z.strictObject({
        canEdit: z.boolean(),
        canDeactivate: z.boolean(),
        canReactivate: z.boolean(),
        canDelete: z.boolean(),
      }),
    }),
  ),
  canCreate: z.boolean(),
}) satisfies z.ZodType<IDepartmentTree>;

export const departmentFormOptionsSchema = z.strictObject({
  parents: z.array(codedRefSchema),
  heads: z.array(
    z.strictObject({
      employeeId: z.uuid(),
      employeeCode: z.string(),
      name: z.string(),
      isManager: z.boolean(),
    }),
  ),
}) satisfies z.ZodType<IDepartmentFormOptions>;

// FIN-01 UC 4.11 and 4.12 (US-08).

export const accessReviewRowSchema = z.strictObject({
  key: z.string(),
  userId: z.uuid().nullable(),
  userName: z.string().nullable(),
  accountStatus: z.enum(['ACTIVE', 'LOCKED']).nullable(),
  companyId: z.uuid(),
  companyName: z.string(),
  role: z.enum(ECompanyRole).nullable(),
  roleName: z.string().nullable(),
  employeeLabel: z.string().nullable(),
  cashSourceLabel: z.string().nullable(),
  assignedByName: z.string().nullable(),
  assignedAt: z.iso.datetime().nullable(),
  notes: z.array(z.string()),
});

export const accessReviewPrintoutSchema = z.strictObject({
  printedAt: z.iso.datetime(),
  rows: z.array(accessReviewRowSchema),
});

export const reviewSessionSchema = z.strictObject({
  id: z.uuid(),
  userId: z.uuid(),
  userName: z.string(),
  device: z.string(),
  browser: z.string().nullable(),
  ip: z.string().nullable(),
  workingCompanyName: z.string().nullable(),
  startedAt: z.iso.datetime(),
  lastActivityAt: z.iso.datetime(),
  endsBy: z.iso.datetime(),
  state: z.enum(['OPEN', 'EXPIRED', 'ENDED']),
  isCurrent: z.boolean(),
  canEnd: z.boolean(),
});

export const sessionReviewFiltersSchema = z.strictObject({
  users: z.array(z.strictObject({ id: z.uuid(), name: z.string(), email: z.string() })),
}) satisfies z.ZodType<ISessionReviewFilters>;

export const reviewLoginAttemptSchema = z.strictObject({
  id: z.uuid(),
  attemptedAt: z.iso.datetime(),
  emailInput: z.string().nullable(),
  userName: z.string().nullable(),
  method: z.enum(['PASSWORD', 'LARK']),
  result: z.enum(['SUCCESS', 'FAILED']),
  failureReason: z.string().nullable(),
  ip: z.string(),
});

export const sessionsEndedSchema = z.strictObject({ endedCount: z.number().int() });

const roleConflictSchema = z.strictObject({
  code: z.enum(ROLE_CONFLICT_CODES),
  roles: z.array(z.enum(ECompanyRole)),
}) satisfies z.ZodType<IRoleConflict>;

export const companyRolesListSchema = z.array(
  z.strictObject({
    companyId: z.uuid(),
    companyCode: z.string(),
    companyName: z.string(),
    isCompanyActive: z.boolean(),
    isDualRoleAllowed: z.boolean(),
    roles: z.array(
      z.strictObject({
        role: z.enum(ECompanyRole),
        name: z.string(),
        assignedByName: z.string().nullable(),
        assignedAt: z.string(),
        headOfDepartmentNames: z.array(z.string()),
        canRemove: z.boolean(),
      }),
    ),
    options: z.array(
      z.strictObject({
        role: z.enum(ECompanyRole),
        name: z.string(),
        block: z.enum(ERoleOptionBlock).nullable(),
        conflict: roleConflictSchema.nullable(),
      }),
    ),
    assignBlock: z.enum(EAssignBlock).nullable(),
  }),
) satisfies z.ZodType<ICompanyRoles[]>;

export const roleMatrixSavedSchema = z.strictObject({
  switchedOnCount: z.number().int(),
  switchedOffCount: z.number().int(),
});

export const roleMatrixSchema = z.strictObject({
  role: z.enum(ECompanyRole),
  version: z.number().int(),
  cells: z.array(
    z.strictObject({
      module: z.enum(EAuditModule),
      action: z.enum(EPermissionAction),
      isOn: z.boolean(),
      hardLock: z.enum(EHardLock).nullable(),
    }),
  ),
  isHeldByCaller: z.boolean(),
}) satisfies z.ZodType<IRoleMatrix>;

export const roleMatrixPageSchema = z.strictObject({
  roles: z.array(
    z.strictObject({
      role: z.enum(ECompanyRole),
      name: z.string(),
      description: z.string().nullable(),
      holderCount: z.number().int(),
    }),
  ),
  canEdit: z.boolean(),
});

/** A refusal that says nothing but its code: any other field makes the test fail. */
export const plainErrorSchema = z.strictObject({
  success: z.literal(false),
  statusCode: z.number().int(),
  code: z.enum(EApiErrorCode),
  message: z.string(),
  path: z.string(),
  timestamp: z.iso.datetime(),
  requestId: z.string(),
}) satisfies z.ZodType<IApiErrorResponse>;

/** The body of a refused login once the pair is locked (FIN-01 UC 4.1, 3b and 3c). */
export const loginLockErrorSchema = z.looseObject({
  retryAfterSeconds: z.number(),
  failedAttempts: z.number().optional(),
});

export const partnerDuplicateSuggestionSchema = z.strictObject({
  partner: codedRefSchema.extend({
    taxCode: z.string().nullable(),
    address: z.string().nullable(),
    status: partnerSchema.shape.status,
    isInternal: z.boolean(),
  }),
  signals: z.array(z.enum(EPartnerDuplicateSignal)).nonempty(),
  matchedMerged: codedRefSchema.nullable(),
}) satisfies z.ZodType<IPartnerDuplicateSuggestion>;

export const partnerImportSchema = z.strictObject({
  id: z.uuid(),
  source: z.enum(EPartnerImportSource),
  fileName: z.string().nullable(),
  externalSystem: z.string().nullable(),
  createdAt: z.iso.datetime(),
  createdBy: userRefSchema.nullable(),
  status: z.enum(EPartnerImportStatus),
  totalRows: z.number().int().positive(),
  lastRowNumber: z.number().int().positive(),
  importedCount: z.number().int().nonnegative(),
  errorCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  pendingCount: z.number().int().nonnegative(),
  failedAtRowNumber: z.number().int().positive().nullable(),
  hasSourceFile: z.literal(false),
}) satisfies z.ZodType<IPartnerImport>;

export const partnerImportRowSchema = z.strictObject({
  id: z.uuid(),
  importId: z.uuid(),
  rowNumber: z.number().int().positive(),
  result: z.enum(EPartnerImportRowResult).nullable(),
  reason: z
    .strictObject({
      code: z.enum(EPartnerImportRowReason),
      column: z.enum(EPartnerImportColumn).nullable(),
      value: z.string().nullable(),
    })
    .nullable(),
  cells: z.partialRecord(z.enum(EPartnerImportColumn), z.string()),
  partner: codedRefSchema.nullable(),
  isCodeAssigned: z.boolean(),
  accountNote: z
    .strictObject({
      fault: z.enum(EPartnerImportAccountFault),
      column: z.enum(EPartnerImportColumn),
    })
    .nullable(),
  suggestions: z.array(partnerDuplicateSuggestionSchema),
}) satisfies z.ZodType<IPartnerImportRow>;

/** What the choice for a row waiting answers. */
export const resolvedPartnerImportRowSchema = partnerImportRowSchema.extend({
  savedAlias: z.string().nullable(),
  savedOldCode: z.string().nullable(),
  createdMergeSuggestions: z.array(partnerSaveMergeSuggestionSchema),
}) satisfies z.ZodType<IResolvedPartnerImportRow>;

export const partnerImportPendingRowSchema = partnerImportRowSchema.extend({
  import: partnerImportSchema.pick({
    id: true,
    source: true,
    fileName: true,
    externalSystem: true,
    createdAt: true,
  }),
  takenCode: z.string().nullable(),
}) satisfies z.ZodType<IPartnerImportPendingRow>;

export const accountSchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  nameEn: z.string().nullable(),
  parentId: z.uuid().nullable(),
  level: z.number().int().positive(),
  type: z.enum(EAccountType),
  balanceNature: z.enum(EBalanceNature).nullable(),
  tracksPartner: z.boolean(),
  tracksForeignCurrency: z.boolean(),
  requiresEmployee: z.boolean(),
  requiresDepartment: z.boolean(),
  requiresProject: z.boolean(),
  requiresExpenseItem: z.boolean(),
  requiresCashSource: z.boolean(),
  isForeignMonetaryItem: z.boolean(),
  postingLocked: z.boolean(),
  manualControlLevel: z.enum(EManualControlLevel),
  status: z.enum(ECatalogStatus),
  termSplit: z.enum(EAccountTermSplit),
  balanceBySubAccount: z.boolean(),
  dueDateSource: z.enum(EAccountDueDateSource).nullable(),
  isOwn: z.boolean(),
  isPostable: z.boolean(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IAccountView>;

export const accountExportSchema = z.strictObject({
  companyName: z.string(),
  exportedAt: z.iso.datetime(),
  exportedBy: z.string(),
  rows: z.array(accountSchema).min(1),
}) satisfies z.ZodType<IAccountExport>;

export const accountRaisePreviewSchema = z.strictObject({
  codes: z.array(z.string()),
  otherCompanyCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IAccountRaisePreview>;

const calendarDaySchema = z.iso.date();

export const accountingOverviewSchema = z.strictObject({
  periods: z.array(
    z.strictObject({
      id: z.uuid(),
      fiscalYear: z.number().int(),
      startDate: calendarDaySchema,
      endDate: calendarDaySchema,
      isLocked: z.boolean(),
    }),
  ),
  currentPeriodId: z.uuid().nullable(),
  draftCount: z.number().int().nonnegative(),
  reconciliation: z.strictObject({
    lastRun: z
      .strictObject({ kind: z.enum(EReconciliationRunKind), finishedAt: z.iso.datetime() })
      .nullable(),
    openDiscrepancyCount: z.number().int().nonnegative(),
  }),
  catchUp: z.strictObject({ from: calendarDaySchema, to: calendarDaySchema }).nullable(),
  payrollImportCount: z.number().int().nonnegative(),
  entryImportCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IAccountingOverview>;

export const accountingLookupsSchema = z.strictObject({
  documentTypes: z.array(codedRefSchema),
  currencies: z.array(
    z.strictObject({
      code: z.string(),
      name: z.string(),
      decimals: z.number().int().nonnegative(),
      isBase: z.boolean(),
    }),
  ),
  cashSources: z.array(
    z.strictObject({
      ...codedRefSchema.shape,
      kind: z.enum(ECashSourceKind),
      currencyCode: z.string(),
      account: codedRefSchema,
    }),
  ),
  expenseItems: z.array(
    z.strictObject({
      ...codedRefSchema.shape,
      parentId: z.uuid().nullable(),
      level: z.number().int().positive(),
      isDeductible: z.boolean(),
    }),
  ),
  projects: z.array(
    z.strictObject({
      ...codedRefSchema.shape,
      subItems: z.array(z.strictObject({ ...codedRefSchema.shape, isDeductible: z.boolean() })),
    }),
  ),
  cashFlowIndicators: z.array(z.strictObject({ ...codedRefSchema.shape, isTotal: z.boolean() })),
}) satisfies z.ZodType<IAccountingLookups>;

const bookFilterOptionsSchema = z.array(
  z.strictObject({ ...codedRefSchema.shape, isInUse: z.boolean() }),
);

export const bookFilterLookupsSchema = z.strictObject({
  documentTypes: bookFilterOptionsSchema,
  departments: bookFilterOptionsSchema,
  expenseItems: bookFilterOptionsSchema,
  projects: bookFilterOptionsSchema,
  cashSources: bookFilterOptionsSchema,
  authors: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
}) satisfies z.ZodType<IBookFilterLookups>;

export const employeeLookupsSchema = z.array(
  z.strictObject({
    ...codedRefSchema.shape,
    department: codedRefSchema.nullable(),
    isResigned: z.boolean(),
  }),
) satisfies z.ZodType<IEmployeeLookup[]>;
/** The answer of every upload route (FIN-13 model: `POST <module>/attachments/upload`). */
export const uploadedFileSchema = z.strictObject({
  storedFileId: z.uuid(),
  fileName: z.string(),
  byteSize: z.number().int().nonnegative(),
  duplicateOf: z.strictObject({ storedFileId: z.uuid(), fileName: z.string() }).nullable(),
}) satisfies z.ZodType<IUploadedStoredFile>;

export const fiscalYearFileSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
  sizeBytes: z.number().int().nonnegative(),
}) satisfies z.ZodType<IFiscalYearFile>;

export const fiscalYearSchema = z.strictObject({
  id: z.uuid(),
  year: z.number().int(),
  startDate: calendarDaySchema,
  endDate: calendarDaySchema,
  status: z.enum(ELockStatus),
  periodCount: z.number().int().nonnegative(),
  lockedPeriodCount: z.number().int().nonnegative(),
  taxNoticeNo: z.string().nullable(),
  taxNoticeDate: calendarDaySchema.nullable(),
  taxNoticeFile: fiscalYearFileSchema.nullable(),
  fsIssuedOn: calendarDaySchema.nullable(),
  fsFile: fiscalYearFileSchema.nullable(),
  isFirstYear: z.boolean(),
  firstPeriodStart: calendarDaySchema.nullable(),
  areDatesLocked: z.boolean(),
  isFirstPeriodLocked: z.boolean(),
  hasEntries: z.boolean(),
  updatedAt: z.iso.datetime(),
  pendingStatementsChange: z
    .strictObject({
      requestId: z.uuid(),
      fsIssuedOn: calendarDaySchema.nullable(),
      fsFile: fiscalYearFileSchema.nullable(),
      requesterName: z.string(),
      canWithdraw: z.boolean(),
    })
    .nullable(),
  replacedFsFiles: z.array(fiscalYearFileSchema.extend({ replacedAt: z.iso.datetime() })),
}) satisfies z.ZodType<IFiscalYearDetail>;

export const accountingPeriodSchema = z.strictObject({
  id: z.uuid(),
  number: z.number().int().positive(),
  startDate: calendarDaySchema,
  endDate: calendarDaySchema,
  status: z.enum(ELockStatus),
  isPreLocked: z.boolean(),
  lockedByName: z.string().nullable(),
  lockedAt: z.iso.datetime().nullable(),
  ledgerHash: z.string().length(64).nullable(),
  pendingReopen: z
    .strictObject({ requestId: z.uuid(), requesterName: z.string(), canWithdraw: z.boolean() })
    .nullable(),
  rights: z.strictObject({
    canLock: z.boolean(),
    canReopen: z.boolean(),
    reopenNeedsApproval: z.boolean(),
    canCheckLedger: z.boolean(),
  }),
}) satisfies z.ZodType<IAccountingPeriodListItem>;

/** FIN-02 UC 4.4: the "Khóa kỳ" dialog. */
export const periodLockPreviewSchema = z.strictObject({
  periodId: z.uuid(),
  period: z.string(),
  companyName: z.string(),
  conditions: z.array(
    z.strictObject({
      number: z.number().int(),
      code: z.enum(EPeriodLockConditionCode),
      isMet: z.boolean(),
      mentions: z.array(z.string()),
      isAwaitingSource: z.boolean(),
      blockingPeriod: z
        .strictObject({ periodId: z.uuid(), fiscalYearId: z.uuid(), period: z.string() })
        .optional(),
      reconciliation: z
        .strictObject({ runId: z.uuid(), isFinished: z.boolean(), discrepancyCount: z.number() })
        .optional(),
      openIncidents: z
        .array(
          z.strictObject({
            id: z.string(),
            checkType: z.enum(ELedgerCheckType),
            period: z.strictObject({
              id: z.uuid(),
              startDate: calendarDaySchema,
              endDate: calendarDaySchema,
            }),
            openedAt: z.iso.datetime(),
          }),
        )
        .optional(),
    }),
  ),
  areConditionsMet: z.boolean(),
  unclassifiedCash: z.strictObject({ count: z.number(), total: z.number() }).nullable(),
  canOpenUnclassifiedCash: z.boolean(),
  expiringReopen: z.strictObject({ requestId: z.uuid(), period: z.string() }).nullable(),
  unsettledAccounts: z.array(
    z.strictObject({ accountId: z.uuid(), code: z.string(), balance: z.number().positive() }),
  ),
}) satisfies z.ZodType<IPeriodLockPreview>;

export const periodReopenResultSchema = z.strictObject({
  outcome: z.enum(EPeriodReopenOutcome),
  period: accountingPeriodSchema,
}) satisfies z.ZodType<IPeriodReopenResult>;

export const periodLockEventSchema = z.strictObject({
  id: z.uuid(),
  action: z.enum(EPeriodLockAction),
  actorName: z.string(),
  occurredAt: z.iso.datetime(),
  reason: z.string().nullable(),
  ledgerHash: z.string().nullable(),
  unclassifiedCashCount: z.number(),
  unclassifiedCashTotal: z.number(),
  isLedgerChanged: z.boolean(),
}) satisfies z.ZodType<IPeriodLockEventView>;

export const periodLedgerCheckSchema = z.strictObject({
  periodId: z.uuid(),
  period: z.string(),
  isMatched: z.boolean(),
  outcome: z.enum(EPeriodLedgerCheckOutcome),
  checkedAt: z.iso.datetime(),
}) satisfies z.ZodType<IPeriodLedgerCheckResult>;

export const fiscalYearDefaultsSchema = z.strictObject({
  isFirstYear: z.boolean(),
  year: z.number().int(),
  startDate: calendarDaySchema,
  endDate: calendarDaySchema,
  canChooseFirstPeriod: z.boolean(),
}) satisfies z.ZodType<IFiscalYearDefaults>;
/** FIN-02 UC 4.13: a currency. */
export const currencySchema = z.strictObject({
  code: z.string(),
  name: z.string(),
  decimals: z.number().int(),
  isBase: z.boolean(),
  status: z.enum(['ACTIVE', 'INACTIVE']),
  isUsed: z.boolean(),
  updatedAt: z.iso.datetime(),
});

const storedFileRefSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
  sizeBytes: z.number().int(),
});

/** FIN-02 UC 4.7: a row of "Quy chế hạch toán". */
export const regulationSchema = z.strictObject({
  id: z.uuid(),
  documentNo: z.string(),
  issuedOn: z.iso.date(),
  appliesFrom: z.iso.date(),
  topic: z.enum(['VOUCHER', 'ACCOUNT', 'LEDGER', 'EXCHANGE_RATE', 'PROVISION', 'OTHER']),
  content: z.string(),
  signedFile: storedFileRefSchema.nullable(),
  isMissingFile: z.boolean(),
  isReferenced: z.boolean(),
  isReferencedByPolicy: z.boolean(),
  unlockedAccountCodes: z.array(z.string()),
  updatedAt: z.iso.datetime(),
});

export const regulationDetailSchema = regulationSchema.extend({
  policyChoices: z.array(z.strictObject({ year: z.number().int(), policyKey: z.string() })),
  accounts: z.array(z.strictObject({ id: z.uuid(), code: z.string() })),
  replacedFiles: z.array(storedFileRefSchema.extend({ replacedAt: z.iso.datetime() })),
});
