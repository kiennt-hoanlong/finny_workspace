import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** The refusals of FIN-02 UC 4.6. The frontend words each from its code and `mentions`. */
export const misaAccountRefusal = {
  /** `mentions`: the row, who changed it, their role at the working company, when. */
  changed: (mentions: string[]) =>
    conflict(EApiErrorCode.MisaAccountChanged, 'Someone else changed this row', mentions),
  /** `mentions`: the row, when. */
  changedByYou: (mentions: string[]) =>
    conflict(EApiErrorCode.MisaAccountChangedByYou, 'You changed this row since', mentions),
  /** QT-27 b, QT-93 h. */
  locked: () =>
    conflict(EApiErrorCode.MisaAccountLocked, 'The old MISA accounts are seeded and never change'),
  exportEmpty: () => conflict(EApiErrorCode.MisaAccountExportEmpty, 'No row to export'),
} as const;
