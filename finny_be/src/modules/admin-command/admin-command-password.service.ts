import { Injectable } from '@nestjs/common';
import { Prisma, SessionEndReason } from '@prisma/client';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { LoginFailureWindowService } from '../auth/login-failure-window.service';
import { SessionsService } from '../sessions/sessions.service';
import { TemporaryPasswordMailService } from '../users/temporary-password-mail.service';
import { ITemporaryPassword, TemporaryPasswordService } from '../users/temporary-password.service';
import { IRecoveryAccount } from '../users/user-recovery.service';

type TAccount = Pick<IRecoveryAccount, 'id' | 'email'>;

/**
 * What the two jobs that give a temporary password share (FIN-01 Bảng 3.4 step 4): unlocking and
 * reissuing. The password is hashed before the transaction, the account is cleared inside it, and
 * the mail leaves after it.
 */
@Injectable()
export class AdminCommandPasswordService {
  constructor(
    private readonly temporaryPasswords: TemporaryPasswordService,
    private readonly passwordMail: TemporaryPasswordMailService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly failureWindow: LoginFailureWindowService,
  ) {}

  create(): Promise<ITemporaryPassword> {
    return this.temporaryPasswords.create();
  }

  /** No session stays open (QT-07 c) and the temporary locks and counts are gone. Uses only `tx`. */
  async clearAccess(tx: Prisma.TransactionClient, { id, email }: TAccount): Promise<void> {
    await this.sessions.endAllOf(
      id,
      { reason: SessionEndReason.PASSWORD_RESET, endedById: null },
      tx,
    );
    await this.loginAttempts.clear(tx, [email]);
  }

  /** Once saved. Whether the password reached the mailbox: it exists nowhere else. */
  async deliver(
    { id, email }: TAccount,
    { password, validUntil }: ITemporaryPassword,
  ): Promise<boolean> {
    await this.failureWindow.forget([email]);
    return this.passwordMail.send({ userId: id, email, password, validUntil });
  }
}
