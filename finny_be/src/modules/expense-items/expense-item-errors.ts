import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { IExpenseItemConflict } from './expense-item.rules';

/** A refused change of an expense item, as a 409 the frontend reads by its code. */
export const expenseItemConflictError = ({ code, mentions }: IExpenseItemConflict): AppException =>
  new AppException(HttpStatus.CONFLICT, code, 'The expense item change is refused', { mentions });
