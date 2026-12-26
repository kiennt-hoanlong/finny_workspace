import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/**
 * The refusal of a token whose session a change of roles ended (FIN-01 UC 4.1, 6a). Answer it only
 * to a token whose signature was checked. No other reason, and nobody's name, is ever told.
 */
export const sessionEndedByRoleChange = (): AppException =>
  new AppException(
    HttpStatus.UNAUTHORIZED,
    EApiErrorCode.SessionEndedByRoleChange,
    'The session ended because the roles of the user changed',
  );
