import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

const refuse = (
  status: HttpStatus,
  code: EApiErrorCode,
  message: string,
  mentions: string[] = [],
): AppException => new AppException(status, code, message, { mentions });

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  refuse(HttpStatus.CONFLICT, code, message, mentions);

/** The refusals of FIN-21 UC 4.9, each read by the frontend from its code. */
export const approvalRefusal = {
  alreadyPending: () =>
    conflict(EApiErrorCode.ApprovalAlreadyPending, 'The same change already waits for the CEO'),
  noDecider: () => conflict(EApiErrorCode.ApprovalNoDecider, 'No other CEO can decide it'),
  targetLocked: () =>
    conflict(EApiErrorCode.ApprovalTargetLocked, 'The record waits for the CEO and is locked'),
  alreadyHandled: () =>
    conflict(EApiErrorCode.ApprovalAlreadyHandled, 'The request was handled already'),
  withdrawDecided: () =>
    conflict(EApiErrorCode.ApprovalWithdrawDecided, 'The CEO decided the request already'),
  noteRequired: () =>
    refuse(HttpStatus.BAD_REQUEST, EApiErrorCode.ApprovalNoteRequired, 'A rejection needs a note'),
  companyInactive: (companyName: string) =>
    conflict(EApiErrorCode.ApprovalCompanyInactive, 'The company of the request is inactive', [
      companyName,
    ]),
  notRequester: () =>
    refuse(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.ApprovalNotRequester,
      'Only the requester withdraws a request',
    ),
  requesterInactive: () =>
    conflict(EApiErrorCode.ApprovalRequesterInactive, 'The requester is locked'),
  requesterLacksPermission: () =>
    conflict(
      EApiErrorCode.ApprovalRequesterLacksPermission,
      'The requester no longer holds the permission of the change',
    ),
  reasonRequired: () =>
    refuse(HttpStatus.BAD_REQUEST, EApiErrorCode.ApprovalReasonRequired, 'A reason is required'),
  reasonTooLong: () =>
    refuse(HttpStatus.BAD_REQUEST, EApiErrorCode.ApprovalReasonTooLong, 'The reason is too long'),
  fileNotAttachable: () =>
    conflict(EApiErrorCode.ApprovalFileNotAttachable, 'The evidence file cannot be attached'),
};
