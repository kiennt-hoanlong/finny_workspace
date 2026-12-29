import { EApiErrorCode, EAuditObjectType } from '@finny/shared';

import { hasErrorCode } from './api-error';
import { formatVnMomentText } from './format-time';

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
 * MSG-CHUNG-02, 03 and 10 (FIN-01 mục 6 dòng 7) for a catalogue of FIN-02 and a partner: which
 * record, who changed or deleted it, the role they did it by when it is known, and when. `null` for
 * any other failure.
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
    name,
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
