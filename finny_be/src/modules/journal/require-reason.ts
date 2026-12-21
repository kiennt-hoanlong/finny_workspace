import { EApiErrorCode } from '@finny/shared';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { findBlankFields } from './journal-amend.rules';

/** QT-19, QT-28, QT-82 g: an amendment and a cancellation say why. */
export const requireReason = (reason: string | undefined): string => {
  const blank = findBlankFields({ reason });
  if (blank.length > 0 || reason === undefined) {
    throw fieldsRejected(blank.map((field) => fieldError(field, EApiErrorCode.FieldRequired)));
  }
  return reason.trim();
};
