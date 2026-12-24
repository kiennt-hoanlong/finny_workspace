import { EApiErrorCode, EApprovalBlockedAction, EApprovalTargetType } from '@finny/shared';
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
  /** 1a, MSG-CHUNG-09: names the record that waits. */
  alreadyPending: (targetType: EApprovalTargetType, targetLabel: string) =>
    conflict(EApiErrorCode.ApprovalAlreadyPending, 'The same change already waits for the CEO', [
      targetType,
      targetLabel,
    ]),
  noDecider: () => conflict(EApiErrorCode.ApprovalNoDecider, 'No other CEO can decide it'),
  /** 1d, MSG-CHUNG-09: names the record and what was refused on it. */
  targetLocked: (
    targetType: EApprovalTargetType,
    targetLabel: string,
    action: EApprovalBlockedAction,
  ) =>
    conflict(EApiErrorCode.ApprovalTargetLocked, 'The record waits for the CEO and is locked', [
      targetType,
      targetLabel,
      action,
    ]),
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
  requesterTemporarilyLocked: () =>
    conflict(
      EApiErrorCode.ApprovalRequesterTemporarilyLocked,
      'Wrong passwords locked the requester for a while',
    ),
  requesterInactive: () =>
    conflict(EApiErrorCode.ApprovalRequesterInactive, 'The requester is locked'),
  /** `mentions`: the requester's name, their role at the company (code or empty), the company. */
  requesterLacksPermission: (mentions: string[]) =>
    conflict(
      EApiErrorCode.ApprovalRequesterLacksPermission,
      'The requester no longer holds the permission of the change',
      mentions,
    ),
  reasonRequired: () =>
    refuse(HttpStatus.BAD_REQUEST, EApiErrorCode.ApprovalReasonRequired, 'A reason is required'),
  reasonTooLong: () =>
    refuse(HttpStatus.BAD_REQUEST, EApiErrorCode.ApprovalReasonTooLong, 'The reason is too long'),
  fileNotAttachable: () =>
    conflict(EApiErrorCode.ApprovalFileNotAttachable, 'The evidence file cannot be attached'),
};
