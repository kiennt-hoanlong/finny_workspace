import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { ICurrencyConflict } from './currency.rules';

/** A refused currency change, as a 409 the frontend reads by its code. */
export const currencyConflictError = ({ code, mentions }: ICurrencyConflict): AppException =>
  new AppException(HttpStatus.CONFLICT, code, 'The currency change is refused', { mentions });
