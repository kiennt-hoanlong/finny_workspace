import { EApiErrorCode, EFileRecordKind, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';

import { isFileTooLarge, toFileSize } from '@/features/stored-file';
import { formatVnDate, hasErrorCode, isApiError } from '@/lib';
import { formatIsoAsVnDate } from '@mindra-ui';

import type { IPartnerAttachment, TFileRecord } from '@finny/shared';
import type { TFunction } from 'i18next';

type TTranslate = TFunction<'partner'>;

const BYTES_PER_MB = 1024 * 1024;
/** HTTP 413: the proxy in front of the API refuses a body it finds too large, without a code. */
const PAYLOAD_TOO_LARGE = 413;

/** The id of "Sửa" of a row, which takes the focus back once the row is edited. */
export const getAttachmentEditId = (attachmentId: string): string =>
  `partner-attachment-edit-${attachmentId}`;

/** "1,2 MB", "420 KB". */
export const formatFileSize = (sizeBytes: number, t: TTranslate): string => {
  const { size, unit } = toFileSize(sizeBytes);
  return t(`attachment.size.${unit}`, { size });
};

/** "Kế toán trưởng, 05/01/2027". */
export const formatUpload = (
  { uploadedBy, uploadedAt }: Pick<IPartnerAttachment, 'uploadedBy' | 'uploadedAt'>,
  t: TTranslate,
): string =>
  t('attachment.uploadedBy', { name: uploadedBy.name, day: formatVnDate(new Date(uploadedAt)) });

/** "DT00125 Công ty TNHH Vật tư Minh An", "BT-2027-00012", "Bút toán nháp ngày 11/01/2027". */
export const formatFileRecord = (record: TFileRecord, t: TTranslate): string => {
  if (record.kind === EFileRecordKind.Partner) return `${record.code} ${record.name}`;
  return (
    record.number ?? t('attachment.draftEntry', { day: formatIsoAsVnDate(record.postingDate) })
  );
};

const tellTooLarge = (name: string, t: TTranslate): string =>
  t('attachment.error.tooLarge', { name, size: UPLOAD_FILE_MAX_BYTES / BYTES_PER_MB });

/**
 * Why a file of "Thêm tệp" is not sent at all: over 20 MB (FIN-21 UC-05 E2), or the same content as
 * `repeatOf`, chosen before it (E6). `null`: it is sent.
 */
export const getUnsentFileText = (
  file: File,
  repeatOf: File | undefined,
  t: TTranslate,
): string | null => {
  if (isFileTooLarge(file)) return tellTooLarge(file.name, t);
  return repeatOf ? t('attachment.error.repeated', { kept: repeatOf.name, name: file.name }) : null;
};

/** The failure is about the one file sent: those after it still go. */
export const isAboutOneFile = (error: unknown): boolean =>
  hasErrorCode(
    error,
    EApiErrorCode.UploadFileTooLarge,
    EApiErrorCode.UploadFileNotStored,
    EApiErrorCode.PartnerFileAlreadyAttached,
    EApiErrorCode.PartnerFileNotAttachable,
  ) || isApiError(error, PAYLOAD_TOO_LARGE);

/** Why one file was not attached (FIN-21 UC-05 E2, E5, E7). */
export const getFileFailureText = (error: unknown, name: string, t: TTranslate): string => {
  if (hasErrorCode(error, EApiErrorCode.PartnerFileAlreadyAttached)) {
    return t('attachment.error.alreadyAttached');
  }
  const isTooLarge =
    hasErrorCode(error, EApiErrorCode.UploadFileTooLarge) || isApiError(error, PAYLOAD_TOO_LARGE);
  return isTooLarge ? tellTooLarge(name, t) : t('attachment.error.notStored');
};
