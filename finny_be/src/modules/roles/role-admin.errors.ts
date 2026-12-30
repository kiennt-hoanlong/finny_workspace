import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/** A refused change to roles or to the matrix (FIN-01 UC 4.9, 4.11); `mentions` fill the sentence. */
export const roleRefusal = (
  code: EApiErrorCode,
  message: string,
  mentions: string[] = [],
): AppException => new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** Another save gave the same role first (3a; MSG-CHUNG-04). */
export const roleAlreadyAssigned = (): AppException =>
  roleRefusal(EApiErrorCode.RoleAlreadyAssigned, 'The role is already assigned');

export const roleNotAssigned = (): AppException =>
  roleRefusal(EApiErrorCode.RoleNotAssigned, 'The role is not held there any more');
