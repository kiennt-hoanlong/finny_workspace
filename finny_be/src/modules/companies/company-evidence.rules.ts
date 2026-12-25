import { EApiErrorCode, IApiFieldError } from '@finny/shared';
import { fieldError } from '../../common/exceptions/fields-rejected';

/** An evidence file comes only with the mark "Được kiêm nhiệm" (Bảng 4.6 row 6a). */
export const checkEvidenceMarked = ({
  isDualRoleAllowed,
  evidenceFileId,
}: {
  isDualRoleAllowed: boolean;
  evidenceFileId?: string | null;
}): IApiFieldError[] =>
  evidenceFileId && !isDualRoleAllowed
    ? [fieldError('evidenceFileId', EApiErrorCode.DualRoleEvidenceInvalid)]
    : [];
