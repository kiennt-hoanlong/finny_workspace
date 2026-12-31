import { EApiErrorCode, EAuditObjectType } from '@finny/shared';

import { hasErrorCode } from './api-error';
import { formatVnMomentText } from './format-time';
import { formatRoleText } from './role-name';

import type { TFunction } from 'i18next';

/** What a kind of record is called when the first, or the second, of its two parts is empty. */
const NAME_VARIANTS: Partial<Record<string, readonly [string, string]>> = {
  [EAuditObjectType.VoucherAttachmentRule]: ['', '_SHARED'],
  [EAuditObjectType.DefaultAccount]: ['_ANY', ''],
};

const getVariant = (kind: string, name: string, detail: string): string => {
  const [withoutName, withoutDetail] = NAME_VARIANTS[kind] ?? ['', ''];
  if (name === '') return withoutName;
  return detail === '' ? withoutDetail : '';
};

/** "Dự án DA-01" inside a sentence: "Bạn vừa đổi dự án DA-01 …". */
const toInSentence = (record: string): string =>
  record.charAt(0).toLocaleLowerCase('vi') + record.slice(1);

/**
 * MSG-CHUNG-02, 03 and 10 (FIN-01 mục 6 dòng 7) for the records of FIN-01 and FIN-02: which record, who changed
 * or deleted it, their role only when they hold just one, and when. `null` for any other failure.
 * `describeDetail`: the words of a feature for a second part the backend sends as a value.
 */
export const findStaleRecordText = (
  error: unknown,
  tCommon: TFunction<'common'>,
  describeDetail: (detail: string) => string = (detail) => detail,
): string | null => {
  const isOwn = hasErrorCode(error, EApiErrorCode.RecordChangedByYou);
  const isRemoved = hasErrorCode(error, EApiErrorCode.RecordRemoved);
  if (!isOwn && !isRemoved && !hasErrorCode(error, EApiErrorCode.RecordChanged)) return null;
  const [kind = '', name = '', detail = '', ...change] = error.mentions;
  const record = tCommon(`recordName.${kind}${getVariant(kind, name, detail)}`, {
    // The matrix is called by its role, which the screens say in the language of the app.
    name: kind === EAuditObjectType.RolePermission ? formatRoleText(name, tCommon) : name,
    detail: describeDetail(detail),
  });
  if (isOwn) {
    const [time = ''] = change;
    return tCommon('stale.changedByYou', {
      record: toInSentence(record),
      time: formatVnMomentText(time),
    });
  }
  const [who = '', role = '', time = ''] = change;
  if (!time) return tCommon('error.changedSinceRead');
  return tCommon(`stale.${isRemoved ? 'removed' : 'changed'}${role ? '' : 'NoRole'}`, {
    record,
    // Nobody's name: Finny did it by itself ("đã được Hệ thống đổi lúc …").
    who: who || tCommon('stale.system'),
    role: tCommon(`companyRole.${role}`, { defaultValue: role }),
    time: formatVnMomentText(time),
  });
};
