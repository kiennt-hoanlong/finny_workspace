import {
  EPartnerHistoryAct,
  EPartnerHistoryField,
  EPartnerHistorySubject,
  EPartnerStatus,
} from '@finny/shared';

import { formatCreditLimit } from './company-setting-format';

import type {
  IPartnerHistoryChange,
  IPartnerHistoryEntry,
  TRecordHistoryValue,
} from '@finny/shared';
import type { TFunction } from 'i18next';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/** The name of each field, as the page and the forms title it: keys of the `partner` namespace. */
const FIELD_LABELS = {
  [EPartnerHistoryField.Code]: 'history.field.code',
  [EPartnerHistoryField.OldCode]: 'field.oldCodes',
  [EPartnerHistoryField.Name]: 'field.name',
  [EPartnerHistoryField.ShortName]: 'field.shortName',
  [EPartnerHistoryField.Kind]: 'field.kind',
  [EPartnerHistoryField.IsForeign]: 'field.isForeign',
  [EPartnerHistoryField.TaxCode]: 'field.taxCode',
  [EPartnerHistoryField.IdentityNo]: 'field.identityNo',
  [EPartnerHistoryField.OtherIdentityNos]: 'field.otherIdentityNos',
  [EPartnerHistoryField.IsCustomer]: 'form.isCustomer',
  [EPartnerHistoryField.IsSupplier]: 'form.isSupplier',
  [EPartnerHistoryField.InternalCompany]: 'field.internalCompanyId',
  [EPartnerHistoryField.Address]: 'field.address',
  [EPartnerHistoryField.Email]: 'field.email',
  [EPartnerHistoryField.Phone]: 'field.phone',
  [EPartnerHistoryField.ContactName]: 'field.contactName',
  [EPartnerHistoryField.DefaultReceivableCreditDays]: 'history.field.receivableCreditDays',
  [EPartnerHistoryField.DefaultPayableCreditDays]: 'history.field.payableCreditDays',
  [EPartnerHistoryField.Groups]: 'field.groups',
  [EPartnerHistoryField.Note]: 'field.note',
  [EPartnerHistoryField.Source]: 'field.source',
  [EPartnerHistoryField.Status]: 'field.status',
  [EPartnerHistoryField.MergedInto]: 'list.column.mergedInto',
  [EPartnerHistoryField.MergedPartner]: 'history.field.mergedPartner',
  [EPartnerHistoryField.VerificationNote]: 'merge.confirm.verification',
  [EPartnerHistoryField.Bank]: 'bank.column.bank',
  [EPartnerHistoryField.ForeignBankName]: 'history.field.foreignBankName',
  [EPartnerHistoryField.SwiftCode]: 'bank.lookup.swiftCode',
  [EPartnerHistoryField.AccountNo]: 'bank.column.accountNo',
  [EPartnerHistoryField.AccountHolder]: 'bank.column.accountHolder',
  [EPartnerHistoryField.Branch]: 'bank.column.branch',
  [EPartnerHistoryField.IsDefault]: 'bank.column.isDefault',
  [EPartnerHistoryField.IsActive]: 'bank.column.status',
  [EPartnerHistoryField.Alias]: 'field.aliases',
  [EPartnerHistoryField.ReceivableAccount]: 'companySetting.field.receivableAccount',
  [EPartnerHistoryField.PayableAccount]: 'companySetting.field.payableAccount',
  [EPartnerHistoryField.CreditLimit]: 'companySetting.field.creditLimit',
  [EPartnerHistoryField.ReceivableCreditDays]: 'companySetting.field.receivableCreditDays',
  [EPartnerHistoryField.PayableCreditDays]: 'companySetting.field.payableCreditDays',
  [EPartnerHistoryField.FileName]: 'attachment.column.name',
  [EPartnerHistoryField.FileCategory]: 'attachment.column.category',
} as const satisfies Record<EPartnerHistoryField, string>;

/** The fields whose value is not shown as the API sends it. */
const VALUE_FORMATS: Partial<
  Record<EPartnerHistoryField, (value: string, t: TTranslate) => string>
> = {
  [EPartnerHistoryField.Kind]: (kind, t) => t(`kind.${kind}`),
  [EPartnerHistoryField.Source]: (source, t) => t(`source.${source}`),
  [EPartnerHistoryField.Status]: (status, t) => t(`status.${status}`),
  [EPartnerHistoryField.CreditLimit]: (amount) => formatCreditLimit(amount),
  [EPartnerHistoryField.FileCategory]: (category, t) => t(`attachment.category.${category}`),
};

/** One side of a change in words; `emptyText` says what an empty one reads. */
const formatValue = (
  field: EPartnerHistoryField,
  value: TRecordHistoryValue,
  emptyText: string,
  t: TTranslate,
): string => {
  if (value === null) return emptyText;
  if (typeof value === 'string') return VALUE_FORMATS[field]?.(value, t) ?? value;
  // An account is in use or not, in the words its own row has.
  if (field === EPartnerHistoryField.IsActive) {
    return t(`status.${value ? EPartnerStatus.Active : EPartnerStatus.Inactive}`);
  }
  return t(value ? 'detail.yes' : 'detail.no');
};

/** The name of a field; one of the settings of a company says which, "… tại Mindra". */
const formatField = (
  field: EPartnerHistoryField,
  companyName: string | null,
  t: TTranslate,
): string => {
  const label = t(FIELD_LABELS[field]);
  return companyName === null
    ? label
    : t('history.fieldAt', { field: label, company: companyName });
};

/**
 * The record of the page a change was on: "Tài khoản ngân hàng 0011004567890", "Tên gọi khác: Cty An
 * Phú", "Tệp đính kèm: GiayPhepKD-MinhAn.pdf", "Thiết lập theo pháp nhân tại Mindra". `null` for the
 * partner itself.
 */
const formatHistorySubject = (
  { subject, subjectName, companyName }: IPartnerHistoryEntry,
  t: TTranslate,
): string | null =>
  subject === EPartnerHistorySubject.Partner
    ? null
    : t(`history.subject.${subject}`, {
        name: subjectName ?? '',
        company: companyName ?? '',
      }).trim();

/** "Thêm đối tác, nguồn Nhập Excel (DanhBaDoiTac-MISA.xlsx)": the first change of a partner. */
const formatCreation = (
  importName: string | null,
  changes: readonly IPartnerHistoryChange[],
  t: TTranslate,
): string => {
  const source = changes.find(({ field }) => field === EPartnerHistoryField.Source);
  const sourceName = formatValue(EPartnerHistoryField.Source, source?.after ?? null, '', t);
  return t('history.created', {
    source: importName === null ? sourceName : `${sourceName} (${importName})`,
  });
};

/** "Gộp DT00131 Cty Minh An vào đối tác này", or on the page of the other one "Gộp vào DT00125 …". */
const formatMerge = (changes: readonly IPartnerHistoryChange[], t: TTranslate): string => {
  const merged = changes.find(({ field }) => field === EPartnerHistoryField.MergedPartner);
  if (merged) return t('history.mergedIn', { partner: merged.after });
  const kept = changes.find(({ field }) => field === EPartnerHistoryField.MergedInto);
  return t('history.mergedInto', { partner: kept?.after });
};

/**
 * "Số ngày được nợ phải thu tại Mindra: 30 thành 45; …" (UC 4.3 step 3); "Mã cũ: bỏ DT00131" for an
 * old code, which only ever goes (step 7).
 */
const formatChanges = (
  changes: readonly IPartnerHistoryChange[],
  companyName: string | null,
  t: TTranslate,
): string =>
  changes
    .map(({ field, before, after }) => {
      const label = formatField(field, companyName, t);
      if (field === EPartnerHistoryField.OldCode) {
        return t('history.dropped', { field: label, value: before });
      }
      return t('history.change', {
        field: label,
        before: formatValue(field, before, t('history.empty'), t),
        after: formatValue(field, after, t('history.empty'), t),
      });
    })
    .join('; ');

/**
 * "Trường đã đổi" of a change (UC 4.3 step 3, FIN-21 UC-03 step 2): what became of the partner, or
 * each field with its value before and after. A record added or deleted is named only: the table
 * of the change has its fields.
 */
export const formatHistorySummary = (
  entry: IPartnerHistoryEntry,
  t: TTranslate,
  tCommon: TFunction<'common'>,
): string => {
  const { act, subject, companyName, importName, changes } = entry;
  const record = formatHistorySubject(entry, t);
  // The company of the setting is one the user may not see (QT-19 b).
  if (changes === null) return `${record} · ${tCommon('history.valuesHidden')}`;
  if (act === EPartnerHistoryAct.Merge) return formatMerge(changes, t);
  if (record === null) {
    return act === EPartnerHistoryAct.Create
      ? formatCreation(importName, changes, t)
      : formatChanges(changes, null, t);
  }
  if (act !== EPartnerHistoryAct.Update && act !== EPartnerHistoryAct.UpdateFile) return record;
  const changed = formatChanges(changes, companyName, t);
  // The field of a setting names its company already.
  return subject === EPartnerHistorySubject.CompanySetting ? changed : `${record} · ${changed}`;
};

/** A line of the table that compares a change: "Địa chỉ", "Số 8 …", "Số 12 …". */
export interface IPartnerHistoryComparison {
  field: EPartnerHistoryField;
  label: string;
  before: string;
  after: string;
}

/**
 * What the table of a change is about, under its title: the record, as "Thêm" alone would not say
 * what was added. The fields of a setting name its company already (Figma 3427:693444), unless their
 * values are hidden from the user.
 */
export const formatComparedRecord = (entry: IPartnerHistoryEntry, t: TTranslate): string | null =>
  entry.subject === EPartnerHistorySubject.CompanySetting && entry.changes !== null
    ? null
    : formatHistorySubject(entry, t);

/** The fields of a change, before and after (UC 4.3 step 3): "—" where there is no value. */
export const formatHistoryComparison = (
  { companyName }: Pick<IPartnerHistoryEntry, 'companyName'>,
  changes: readonly IPartnerHistoryChange[],
  t: TTranslate,
): IPartnerHistoryComparison[] =>
  changes.map(({ field, before, after }) => ({
    field,
    label: formatField(field, companyName, t),
    before: formatValue(field, before, t('companySetting.none'), t),
    after: formatValue(field, after, t('companySetting.none'), t),
  }));
