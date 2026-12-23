import { EApiErrorCode, ECatalogStatus, EExpenseItemStatus, EProjectStatus } from '@finny/shared';

import { getErrorTextKey, isApiError } from '@/lib';

import type { TFunction } from 'i18next';

interface IProjectErrorTextContext {
  t: TFunction<'project'>;
  /** The refusals every catalogue of FIN-02 shares are written once, with the chart of accounts. */
  tAccount: TFunction<'account'>;
  tCommon: TFunction<'common'>;
  /** The working company: an inactive one is named. */
  companyName: string;
  /** Holds the administrator role somewhere: refused with its own sentence (UC 4.1 4b). */
  isAdministrator: boolean;
}

/** What each refusal of UC 4.15 quotes, in the order of `mentions` (see `api-error.ts`). */
const MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.ProjectCodeTaken]: ['code'],
  [EApiErrorCode.ProjectEndBeforeStart]: [],
  [EApiErrorCode.ProjectCustomerNotSelectable]: [],
  [EApiErrorCode.ProjectManagerNotSelectable]: [],
  [EApiErrorCode.ProjectInUse]: [],
  [EApiErrorCode.ProjectSubItemCodeTaken]: ['projectCode'],
  [EApiErrorCode.ProjectSubItemNameTaken]: ['name', 'projectCode'],
  [EApiErrorCode.ProjectClosed]: ['projectCode'],
  [EApiErrorCode.ProjectInternal]: ['projectCode'],
  [EApiErrorCode.ProjectSubItemCostTypeRequired]: [],
  [EApiErrorCode.ProjectSubItemCostTypeNotItem]: [],
  [EApiErrorCode.ProjectSubItemInUse]: [],
};

/** QT-93 h: one sentence for any locked field. */
const LOCKED_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.ProjectCodeLocked,
  EApiErrorCode.ProjectSubItemCodeLocked,
  EApiErrorCode.ProjectClosedNameOnly,
]);

const PROJECT_STATUSES: ReadonlySet<string> = new Set(Object.values(EProjectStatus));
const SUB_ITEM_STATUSES: ReadonlySet<string> = new Set(Object.values(ECatalogStatus));
const COST_TYPE_STATUSES: ReadonlySet<string> = new Set(Object.values(EExpenseItemStatus));

/** QT-93 e and 1f: the sentences that name a status. */
const describeStatus = (
  code: EApiErrorCode,
  mentions: readonly string[],
  t: TFunction<'project'>,
): string | null => {
  if (code === EApiErrorCode.ProjectStatusChanged) {
    const [project = '', status = ''] = mentions;
    const label = PROJECT_STATUSES.has(status) ? t(`status.${status}`) : status;
    return t(`error.${code}`, { code: project, status: label });
  }
  if (code === EApiErrorCode.ProjectSubItemStatusChanged) {
    const [name = '', status = ''] = mentions;
    const label = SUB_ITEM_STATUSES.has(status) ? t(`subItemStatus.${status}`) : status;
    return t(`error.${code}`, { name, status: label });
  }
  if (code === EApiErrorCode.ProjectSubItemCostTypeNotActive) {
    const [costCode = '', name = '', status = ''] = mentions;
    const label = COST_TYPE_STATUSES.has(status) ? t(`costTypeStatus.${status}`) : status;
    return t(`error.${code}`, { code: costCode, name, status: label });
  }
  return null;
};

/** 3c and mục 2.3 dòng 15 for a request sent around the form: the same words as the form's. */
const describeTextField = (
  code: EApiErrorCode,
  [field = '']: readonly string[],
  t: TFunction<'project'>,
): string | null => {
  const isName = field === 'name';
  switch (code) {
    case EApiErrorCode.ProjectFieldRequired:
      return t(isName ? 'error.nameRequired' : 'error.codeRequired');
    case EApiErrorCode.ProjectSubItemFieldRequired:
      return t(isName ? 'error.subItemNameRequired' : 'error.subItemCodeRequired');
    case EApiErrorCode.ProjectCodeInvalid:
      return t('error.codeChars');
    case EApiErrorCode.ProjectSubItemCodeInvalid:
      return t('error.subItemCodeChars');
    default:
      return null;
  }
};

/** NFR 7: no answer from Finny, here or behind this app's server; what was typed stays. */
const isConnectionLost = (error: unknown): boolean =>
  error instanceof TypeError ||
  (isApiError(error) && error.code === EApiErrorCode.UpstreamUnavailable);

/** The sentence of a failed request on the projects, word for word as UC 4.15 writes it. */
export const getProjectErrorText = (error: unknown, context: IProjectErrorTextContext): string => {
  const { t, tAccount, tCommon, companyName, isAdministrator } = context;
  if (isConnectionLost(error)) return t('error.connectionLost');
  if (!isApiError(error)) return tCommon(getErrorTextKey(error));
  const { code, mentions } = error;
  const withStatus = describeStatus(code, mentions, t);
  if (withStatus !== null) return withStatus;
  const textField = describeTextField(code, mentions, t);
  if (textField !== null) return textField;
  if (LOCKED_CODES.has(code)) return t('error.locked');
  // NFR 9: the form was opened at another company than the one now worked in.
  if (code === EApiErrorCode.WorkingCompanyChanged) return t('error.workingCompanyChanged');
  const names = MENTIONS[code];
  if (names) {
    const quoted = Object.fromEntries(names.map((name, i) => [name, mentions[i]]));
    return t(`error.${code}`, { ...quoted, company: companyName });
  }
  if (code === EApiErrorCode.CompanyInactive) {
    return tAccount('error.companyInactive', { company: companyName });
  }
  if (code === EApiErrorCode.PermissionDenied) {
    return isAdministrator ? tAccount('error.administrator') : tAccount('error.forbidden');
  }
  return tCommon(getErrorTextKey(error));
};
