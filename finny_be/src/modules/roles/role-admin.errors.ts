import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/** A refused change to roles or to the matrix (FIN-01 UC 4.9, 4.11); `mentions` fill the sentence. */
export const roleRefusal = (
  code: EApiErrorCode,
  message: string,
  mentions: string[] = [],
): AppException => new AppException(HttpStatus.CONFLICT, code, message, { mentions });

export const roleChanged = (): AppException =>
  roleRefusal(EApiErrorCode.RoleChanged, 'Someone else changed this role. Reload the page.');

export const roleNotAssigned = (): AppException =>
  roleRefusal(EApiErrorCode.RoleNotAssigned, 'The role is not held there any more');
