import {
  EAuditAction,
  EAuditObjectType,
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerKind,
  EPartnerStatus,
  IPartnerHistoryChange,
  IPartnerHistoryEntry,
  maskPartnerNumber,
  TRecordHistoryValue,
} from '@finny/shared';
import { IHistoryLine, toValue, valuesOf } from '../audit-log/record-history.rules';
import { PARTNER_ATTACHMENT_AUDIT_SELECT } from './partner-attachment.view';
import {
  BANK_ACCOUNT_AUDIT_SELECT,
  PARTNER_AUDIT_SELECT,
  PARTNER_COMPANY_SETTING_AUDIT_SELECT,
} from './partner-audit.service';
import { maskPersonNumber } from './partner.view';

type TStored = Record<string, unknown>;

/** The kinds of record a stored value points to by id. */
export type TPartnerReference = 'PARTNER' | 'COMPANY' | 'GROUP' | 'BANK' | 'FILE';

/** One audit line about the partner or a record of its page, with the name of who acted. */
export interface IPartnerHistoryLine extends IHistoryLine {
  companyId: string | null;
}

/** An edit that made a person of an organization, or the other way round. */
export interface IPartnerKindChange {
  seq: number;
  /** What the partner was until then. */
  from: EPartnerKind;
}

/** What the lines of a page are shown with, read once for all of them. */
export interface IPartnerHistoryPage {
  /** What the partner is now. */
  kind: EPartnerKind;
  /** Oldest first. */
  kindChanges: readonly IPartnerKindChange[];
  decrypt: (stored: string) => string;
  /** Each related record as it is named now, by id. */
  names: Record<TPartnerReference, ReadonlyMap<string, string>>;
  /** The number of an account whose line does not hold it, by the id of the account. */
  accountNos: ReadonlyMap<string, string>;
  /** The companies whose settings the viewer may see (QT-19 b). */
  viewedCompanyIds: ReadonlySet<string>;
  /** The import that added the partner, if one did. */
  importName: string | null;
}

/**
 * What a line is shown with: `kind` says whether its account numbers are masked, as a person's are
 * (QT-34 a).
 */
type TLinePage = Omit<IPartnerHistoryPage, 'kindChanges'>;

type TShow = (value: unknown, page: TLinePage) => TRecordHistoryValue;

/** How a field of the log is shown: under which name, and its value as it is unless said here. */
interface IFieldRule {
  field: EPartnerHistoryField;
  /** The value is the id of such a record, or a list of them. */
  reference?: TPartnerReference;
  show?: TShow;
}

const joinValues = (values: readonly string[]): string | null => values.join(', ') || null;

/** An ID number, kept for a person only: masked whatever the partner is now. */
const showIdentityNo: TShow = (value, { decrypt }) =>
  typeof value === 'string' ? maskPartnerNumber(decrypt(value)) : null;

/** The list is encrypted as one text. */
const showIdentityNos: TShow = (value, { decrypt }) => {
  const numbers: unknown = typeof value === 'string' ? JSON.parse(decrypt(value)) : null;
  return Array.isArray(numbers)
    ? joinValues(numbers.map((number) => maskPartnerNumber(String(number))))
    : null;
};

/** In full for an organization (QT-34 d). */
const showAccountNo: TShow = (value, { kind, decrypt }) =>
  typeof value === 'string' ? maskPersonNumber(kind, decrypt(value)) : null;

/**
 * The numbers of a line are those of what the partner was when it was written, which is how FIN-21
 * keeps them: an organization that was a person does not give away the numbers it had then. Once it
 * is a person, all of them are a person's.
 */
const kindOfLine = (
  { seq }: IPartnerHistoryLine,
  { kind, kindChanges }: IPartnerHistoryPage,
): EPartnerKind =>
  kind === EPartnerKind.Individual
    ? kind
    : (kindChanges.find((change) => change.seq > seq)?.from ?? kind);

/** The ids a stored value holds: one, a list, or none. */
const idsOf = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value]).filter((id): id is string => typeof id === 'string');

const {
  Partner,
  PartnerAlias,
  PartnerAttachment,
  PartnerBankAccount,
  PartnerCompanySetting,
  PartnerMergeSuggestion,
} = EAuditObjectType;

/**
 * The fields of each kind of line, in the order of its form (Bảng 4.2, 4.5, 4.7). The types ask for
 * every field the log keeps, so that none it starts to keep is left out of the history.
 */
const PARTNER_RULES = {
  code: { field: EPartnerHistoryField.Code },
  name: { field: EPartnerHistoryField.Name },
  shortName: { field: EPartnerHistoryField.ShortName },
  kind: { field: EPartnerHistoryField.Kind },
  isForeign: { field: EPartnerHistoryField.IsForeign },
  taxCode: { field: EPartnerHistoryField.TaxCode },
  identityNo: { field: EPartnerHistoryField.IdentityNo, show: showIdentityNo },
  otherIdentityNos: { field: EPartnerHistoryField.OtherIdentityNos, show: showIdentityNos },
  isCustomer: { field: EPartnerHistoryField.IsCustomer },
  isSupplier: { field: EPartnerHistoryField.IsSupplier },
  internalCompanyId: { field: EPartnerHistoryField.InternalCompany, reference: 'COMPANY' },
  address: { field: EPartnerHistoryField.Address },
  email: { field: EPartnerHistoryField.Email },
  phone: { field: EPartnerHistoryField.Phone },
  contactName: { field: EPartnerHistoryField.ContactName },
  receivableCreditDays: { field: EPartnerHistoryField.DefaultReceivableCreditDays },
  payableCreditDays: { field: EPartnerHistoryField.DefaultPayableCreditDays },
  groupIds: { field: EPartnerHistoryField.Groups, reference: 'GROUP' },
  note: { field: EPartnerHistoryField.Note },
  source: { field: EPartnerHistoryField.Source },
  status: { field: EPartnerHistoryField.Status },
  mergedIntoId: { field: EPartnerHistoryField.MergedInto, reference: 'PARTNER' },
} as const satisfies Record<
  Exclude<keyof typeof PARTNER_AUDIT_SELECT, 'groups'> | 'groupIds',
  IFieldRule
>;

const ACCOUNT_RULES = {
  bankId: { field: EPartnerHistoryField.Bank, reference: 'BANK' },
  foreignBankName: { field: EPartnerHistoryField.ForeignBankName },
  foreignSwiftCode: { field: EPartnerHistoryField.SwiftCode },
  accountNo: { field: EPartnerHistoryField.AccountNo, show: showAccountNo },
  accountHolder: { field: EPartnerHistoryField.AccountHolder },
  branch: { field: EPartnerHistoryField.Branch },
  isDefault: { field: EPartnerHistoryField.IsDefault },
  isActive: { field: EPartnerHistoryField.IsActive },
} as const satisfies Record<Exclude<keyof typeof BANK_ACCOUNT_AUDIT_SELECT, 'id'>, IFieldRule>;

const SETTING_RULES = {
  receivableAccountCode: { field: EPartnerHistoryField.ReceivableAccount },
  payableAccountCode: { field: EPartnerHistoryField.PayableAccount },
  creditLimit: { field: EPartnerHistoryField.CreditLimit },
  receivableCreditDays: { field: EPartnerHistoryField.ReceivableCreditDays },
  payableCreditDays: { field: EPartnerHistoryField.PayableCreditDays },
} as const satisfies Record<
  Exclude<keyof typeof PARTNER_COMPANY_SETTING_AUDIT_SELECT, 'partnerId' | 'companyId'>,
  IFieldRule
>;

const ATTACHMENT_RULES = {
  storedFileId: { field: EPartnerHistoryField.FileName, reference: 'FILE' },
  category: { field: EPartnerHistoryField.FileCategory },
  note: { field: EPartnerHistoryField.Note },
} as const satisfies Record<
  Exclude<keyof typeof PARTNER_ATTACHMENT_AUDIT_SELECT, 'id' | 'partnerId'>,
  IFieldRule
>;

/** The line of a confirmed merge, on the partner kept. */
const MERGE_RULES = {
  mergedPartnerId: { field: EPartnerHistoryField.MergedPartner, reference: 'PARTNER' },
  verificationNote: { field: EPartnerHistoryField.VerificationNote },
} as const satisfies Record<string, IFieldRule>;

interface ILineKind {
  subject: EPartnerHistorySubject;
  rules: Readonly<Record<string, IFieldRule>>;
}

const LINE_KINDS: Readonly<Record<string, ILineKind | undefined>> = {
  [Partner]: {
    subject: EPartnerHistorySubject.Partner,
    // An old code is no field of the partner: it has a line only when it is taken off (step 7).
    rules: { ...PARTNER_RULES, oldCode: { field: EPartnerHistoryField.OldCode } },
  },
  [PartnerMergeSuggestion]: { subject: EPartnerHistorySubject.Partner, rules: MERGE_RULES },
  [PartnerBankAccount]: { subject: EPartnerHistorySubject.BankAccount, rules: ACCOUNT_RULES },
  [PartnerAlias]: {
    subject: EPartnerHistorySubject.Alias,
    rules: { name: { field: EPartnerHistoryField.Alias } },
  },
  [PartnerCompanySetting]: {
    subject: EPartnerHistorySubject.CompanySetting,
    rules: SETTING_RULES,
  },
  [PartnerAttachment]: { subject: EPartnerHistorySubject.Attachment, rules: ATTACHMENT_RULES },
};

const kindOf = ({ objectType }: IPartnerHistoryLine): ILineKind => {
  const kind = LINE_KINDS[objectType];
  if (!kind) {
    throw new Error(`The history of a partner has no line of ${objectType}`);
  }
  return kind;
};

/**
 * A person's tax code is logged encrypted under a name of its own (`auditTaxCode`), so a change of
 * kind moves the number from one name to the other. Both are read as the tax code: a person's is
 * masked, as is any number of a partner that is a person now.
 */
const readTaxCode = (
  { taxCode, personalTaxCode }: TStored,
  { kind, decrypt }: TLinePage,
): { number: string; shown: string } | null => {
  if (typeof personalTaxCode === 'string') {
    const number = decrypt(personalTaxCode);
    return { number, shown: maskPartnerNumber(number) };
  }
  return typeof taxCode === 'string'
    ? { number: taxCode, shown: maskPersonNumber(kind, taxCode) }
    : null;
};

const composeTaxCodeChange = (
  before: TStored,
  after: TStored,
  page: TLinePage,
): IPartnerHistoryChange[] => {
  const [from, to] = [readTaxCode(before, page), readTaxCode(after, page)];
  return from?.number === to?.number
    ? []
    : [
        {
          field: EPartnerHistoryField.TaxCode,
          before: from?.shown ?? null,
          after: to?.shown ?? null,
        },
      ];
};

const showValue = (
  { reference, show = toValue }: IFieldRule,
  value: unknown,
  page: TLinePage,
): TRecordHistoryValue =>
  reference
    ? joinValues(
        idsOf(value)
          .flatMap((id) => page.names[reference].get(id) ?? [])
          .sort(),
      )
    : show(value, page);

/** An update of a file also names the file, which is the same before and after. */
const isUnchanged = (key: string, before: TStored, after: TStored): boolean =>
  key in before && key in after && before[key] === after[key];

/** The fields a line holds, in the order of `rules`: an update holds those that changed. */
const composeChanges = (
  rules: ILineKind['rules'],
  before: TStored,
  after: TStored,
  page: TLinePage,
): IPartnerHistoryChange[] =>
  Object.entries(rules).flatMap(([key, rule]) => {
    if (rule.field === EPartnerHistoryField.TaxCode) {
      return composeTaxCodeChange(before, after, page);
    }
    return (key in before || key in after) && !isUnchanged(key, before, after)
      ? [
          {
            field: rule.field,
            before: showValue(rule, before[key], page),
            after: showValue(rule, after[key], page),
          },
        ]
      : [];
  });

const FILE_ACTS: Readonly<Partial<Record<string, EPartnerHistoryAct>>> = {
  [EAuditAction.Create]: EPartnerHistoryAct.AttachFile,
  [EAuditAction.Delete]: EPartnerHistoryAct.DetachFile,
};

const actOf = ({ action, objectType }: IPartnerHistoryLine, after: TStored): EPartnerHistoryAct => {
  if (objectType === PartnerAttachment) {
    return FILE_ACTS[action] ?? EPartnerHistoryAct.UpdateFile;
  }
  if (objectType === PartnerMergeSuggestion || after.status === EPartnerStatus.Merged) {
    return EPartnerHistoryAct.Merge;
  }
  // The page never adds nor deletes a row of the settings: it fills one in or empties it.
  if (objectType === PartnerCompanySetting) {
    return EPartnerHistoryAct.Update;
  }
  if (action === EAuditAction.Create) {
    return EPartnerHistoryAct.Create;
  }
  return action === EAuditAction.Delete ? EPartnerHistoryAct.Delete : EPartnerHistoryAct.Update;
};

/** The number an account line holds, still encrypted: an update holds it only if it changed. */
const storedAccountNo = (line: IPartnerHistoryLine): string | null => {
  const accountNo = valuesOf(line.after).accountNo ?? valuesOf(line.before).accountNo;
  return typeof accountNo === 'string' ? accountNo : null;
};

/**
 * The child record a line is about, by name: an account by its number, an alias by itself, a file by
 * its name.
 */
const nameSubject = (line: IPartnerHistoryLine, page: TLinePage): string | null => {
  if (line.objectType === PartnerAttachment) {
    const [fileId = ''] = [line.after, line.before].flatMap((values) =>
      idsOf(valuesOf(values).storedFileId),
    );
    return page.names.FILE.get(fileId) ?? null;
  }
  if (line.objectType === PartnerAlias) {
    const name = valuesOf(line.after).name ?? valuesOf(line.before).name;
    return typeof name === 'string' ? name : null;
  }
  if (line.objectType !== PartnerBankAccount) {
    return null;
  }
  const stored = storedAccountNo(line);
  const accountNo = stored ? page.decrypt(stored) : page.accountNos.get(line.objectId ?? '');
  return accountNo === undefined ? null : maskPersonNumber(page.kind, accountNo);
};

/** The row of one audit line (UC 4.3 step 3). */
export const toPartnerHistoryEntry = (
  line: IPartnerHistoryLine,
  page: IPartnerHistoryPage,
): IPartnerHistoryEntry => {
  const before = valuesOf(line.before);
  const after = valuesOf(line.after);
  const { subject, rules } = kindOf(line);
  const act = actOf(line, after);
  const linePage = { ...page, kind: kindOfLine(line, page) };
  const changes = composeChanges(rules, before, after, linePage);
  const isHidden =
    subject === EPartnerHistorySubject.CompanySetting &&
    !page.viewedCompanyIds.has(line.companyId ?? '');
  return {
    // The form `RecordHistoryQueryDto.upTo` takes: a line gives one row here.
    id: `${line.seq}-0`,
    occurredAt: line.occurredAt.toISOString(),
    actorName: line.actorName,
    act,
    subject,
    subjectName: nameSubject(line, linePage),
    companyName:
      subject === EPartnerHistorySubject.CompanySetting
        ? (page.names.COMPANY.get(line.companyId ?? '') ?? null)
        : null,
    importName:
      line.objectType === Partner && act === EPartnerHistoryAct.Create ? page.importName : null,
    changes: isHidden
      ? null
      : // A line of a creation or a deletion holds every field: those without a value say nothing.
        changes.filter((change) => change.before !== null || change.after !== null),
  };
};

export interface IPartnerHistoryReferences {
  ids: Record<TPartnerReference, string[]>;
  /** The accounts whose lines do not hold their number. */
  accountIds: string[];
}

/** What the lines point to, to read the names of each kind in one query. */
export const collectPartnerHistoryReferences = (
  lines: readonly IPartnerHistoryLine[],
): IPartnerHistoryReferences => {
  const ids: Record<TPartnerReference, Set<string>> = {
    PARTNER: new Set(),
    COMPANY: new Set(),
    GROUP: new Set(),
    BANK: new Set(),
    FILE: new Set(),
  };
  const accountIds = new Set<string>();
  for (const line of lines) {
    if (line.companyId) {
      ids.COMPANY.add(line.companyId);
    }
    for (const [key, { reference }] of Object.entries(kindOf(line).rules)) {
      if (reference) {
        [valuesOf(line.before)[key], valuesOf(line.after)[key]]
          .flatMap(idsOf)
          .forEach((id) => ids[reference].add(id));
      }
    }
    if (line.objectType === PartnerBankAccount && line.objectId && !storedAccountNo(line)) {
      accountIds.add(line.objectId);
    }
  }
  return {
    ids: {
      PARTNER: [...ids.PARTNER],
      COMPANY: [...ids.COMPANY],
      GROUP: [...ids.GROUP],
      BANK: [...ids.BANK],
      FILE: [...ids.FILE],
    },
    accountIds: [...accountIds],
  };
};
