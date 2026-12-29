import { BOOK_PRINT_ROWS_MAX, EApiErrorCode, LEDGER_LINES_MAX } from '@finny/shared';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

const unprocessable = (code: EApiErrorCode, message: string, mentions?: string[]): AppException =>
  new AppException(HttpStatus.UNPROCESSABLE_ENTITY, code, message, { mentions });

/** The refusals of the ledger and of the balance tables (FIN-13 UC 4.7 to 4.9). */
export const ledgerErrors = {
  /** Also for a record of another company: whether it exists there is not told (FIN-01 QT-08). */
  notFound: (what: 'account' | 'partner' | 'employee' | 'fund source'): NotFoundException =>
    new NotFoundException(`No such ${what} at the working company`),

  rangeTooWide: (): AppException =>
    unprocessable(
      EApiErrorCode.LedgerRangeTooWide,
      `The ledger holds more than ${LEDGER_LINES_MAX} lines in these days`,
    ),

  /** UC 4.8, 5b. */
  notPartyTracked: (accountCode: string): AppException =>
    unprocessable(
      EApiErrorCode.AccountNotPartyTracked,
      'The account keeps no balance by partner or by employee',
      [accountCode],
    ),

  exportEmpty: (): AppException =>
    unprocessable(EApiErrorCode.LedgerExportEmpty, 'There is no line to export'),

  /** UC 4.7, 10b. */
  printEmpty: (): AppException =>
    unprocessable(EApiErrorCode.BookPrintEmpty, 'There is no row to print'),

  printTooLong: (): AppException =>
    unprocessable(
      EApiErrorCode.BookPrintTooLong,
      `There are more than ${BOOK_PRINT_ROWS_MAX} rows to print`,
    ),
};
