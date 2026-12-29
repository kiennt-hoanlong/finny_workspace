import { EApiErrorCode, ESessionDevice } from '@finny/shared';

import { formatVnDateTime, getErrorTextKey, isApiError, isSaveLost } from '@/lib';

import type { IMyProfile, IProfileSession, IUpdateMyProfileInput } from '@finny/shared';

import type { TProfileFormInput } from './schemas';

/** Keys of the `profile` namespace. */
export const SESSION_DEVICE_LABEL_KEYS = {
  [ESessionDevice.Phone]: 'sessions.phone',
  [ESessionDevice.Tablet]: 'sessions.tablet',
  [ESessionDevice.Computer]: 'sessions.computer',
} as const satisfies Record<ESessionDevice, string>;

/** `Máy tính · Chrome`, or the device alone when the browser is not known. */
export const formatSessionDevice = (
  deviceLabel: string,
  browser: IProfileSession['browser'],
): string => (browser ? `${deviceLabel} · ${browser}` : deviceLabel);

/** A moment the API sends as an ISO string, as `dd/MM/yyyy HH:mm` in Vietnam time. */
export const formatProfileTime = (iso: string): string => formatVnDateTime(new Date(iso));

export const toProfileFormValues = ({
  phone,
  defaultCompanyId,
}: IMyProfile): TProfileFormInput => ({
  phone: phone ?? '',
  defaultCompanyId: defaultCompanyId ?? '',
});

export const toUpdateProfileInput = ({
  phone,
  defaultCompanyId,
}: TProfileFormInput): IUpdateMyProfileInput => ({
  phone: phone.trim() || null,
  defaultCompanyId: defaultCompanyId || null,
});

type TProfileErrorKey =
  | 'profile:account.phoneInvalid'
  | 'profile:account.defaultCompanyNotAllowed'
  | 'profile:sessions.notFound'
  | 'profile:sessions.cannotEndCurrent';

const PROFILE_ERROR_BY_CODE: Partial<Record<EApiErrorCode, TProfileErrorKey>> = {
  [EApiErrorCode.ValidationFailed]: 'profile:account.phoneInvalid',
  [EApiErrorCode.DefaultCompanyNotAllowed]: 'profile:account.defaultCompanyNotAllowed',
  [EApiErrorCode.SessionNotFound]: 'profile:sessions.notFound',
  [EApiErrorCode.CannotEndCurrentSession]: 'profile:sessions.cannotEndCurrent',
};

/** What to say about a refused step of the profile, with its namespace. */
export const getProfileErrorTextKey = (error: unknown): string => {
  const key = isApiError(error) ? PROFILE_ERROR_BY_CODE[error.code] : undefined;
  return key ?? `common:${getErrorTextKey(error)}`;
};

/** The same for "Lưu", which says of a lost connection that nothing was saved (MSG-CHUNG-34). */
export const getProfileSaveErrorTextKey = (error: unknown): string =>
  isSaveLost(error) ? 'common:error.notSaved' : getProfileErrorTextKey(error);
