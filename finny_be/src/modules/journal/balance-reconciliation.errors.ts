import { EApiErrorCode, ELedgerCheckType } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

/** The refusals of the routes of "Đối soát số dư" (api-catalogue section 4, G7). */
export const reconciliationErrors = {
  /** Also for a run of another company: whether it exists there is not told (FIN-01 QT-08). */
  runNotFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.NotFound,
      'No such reconciliation run at the working company',
    ),

  /** Also for a line of another company. */
  discrepancyNotFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.DiscrepancyNotFound,
      'No such discrepancy at the working company',
    ),

  attachmentNotFound: (): AppException =>
    new AppException(
      HttpStatus.NOT_FOUND,
      EApiErrorCode.NotFound,
      'No such evidence file of the discrepancy',
    ),

  /** By someone else, by a recalculation, or by a run that no longer found it. */
  discrepancyAlreadyResolved: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.DiscrepancyAlreadyResolved,
      'The discrepancy is already resolved',
    ),

  attachmentLimit: (): AppException =>
    new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.DiscrepancyAttachmentLimit,
      'Too many evidence files for one marking',
    ),

  recalculationRunning: (): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.RecalculationRunning,
      'The balances of this company are already being recalculated',
    ),

  /** UC 4.13, 11a. `month`: `YYYY-MM`. */
  incidentOpen: (checkType: ELedgerCheckType, month: string): AppException =>
    new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.LedgerIncidentOpen,
      'The books of this company have an open tampering incident',
      { mentions: [checkType, month] },
    ),
};
