import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IProjectConflict } from './project.rules';

/** A value the picker never offers: the request is wrong, not in conflict with the data. */
const BAD_CHOICES: readonly EApiErrorCode[] = [
  EApiErrorCode.ProjectCustomerNotSelectable,
  EApiErrorCode.ProjectManagerNotSelectable,
  EApiErrorCode.ProjectFieldRequired,
  EApiErrorCode.ProjectCodeInvalid,
  EApiErrorCode.ProjectSubItemFieldRequired,
  EApiErrorCode.ProjectSubItemCodeInvalid,
];

/** A refused change of a project or a sub item, read by the frontend by its code. */
export const projectConflictError = ({ code, mentions }: IProjectConflict): AppException =>
  new AppException(
    BAD_CHOICES.includes(code) ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT,
    code,
    'The project change is refused',
    { mentions },
  );

export const refuseProjectChange = (found: IProjectConflict | null): void => {
  if (found) {
    throw projectConflictError(found);
  }
};
