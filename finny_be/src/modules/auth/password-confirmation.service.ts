import { EApiErrorCode, LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../../common/exceptions/too-many-login-attempts.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { TUserCredentials, UserCredentialsService } from '../users/user-credentials.service';
import { LoginAttemptsService, UNKNOWN_IP } from './login-attempts.service';
import { ILockTarget, TemporaryLockService } from './temporary-lock.service';

const refusal = (code: EApiErrorCode, message: string): AppException =>
  new AppException(HttpStatus.FORBIDDEN, code, message);

/** A change that must not be made without the caller's own password came without it. */
export const passwordConfirmationRequiredError = (): AppException =>
  refusal(EApiErrorCode.PasswordConfirmationRequired, 'Confirm with your password');

/**
 * Checks the password a signed-in user types again: before a sensitive action (FIN-01 QT-03b) and
 * when changing it (UC 4.2). A wrong one counts like a wrong login, under the same pair of email
 * and IP address, and while that pair is locked nothing is checked (QT-05 e f).
 */
@Injectable()
export class PasswordConfirmationService {
  constructor(
    private readonly credentials: UserCredentialsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly temporaryLock: TemporaryLockService,
  ) {}

  async confirm(
    user: IAuthUser,
    password: string | undefined,
    audit: IAuditContext,
  ): Promise<void> {
    if (!password || password.length > LOGIN_PASSWORD_MAX_LENGTH) {
      throw passwordConfirmationRequiredError();
    }
    await this.check(user, password, audit, () =>
      refusal(EApiErrorCode.PasswordConfirmationWrong, 'Wrong password'),
    );
  }

  /** Answers the credentials the password was right for; throws `wrong()` or a lock otherwise. */
  async check(
    user: IAuthUser,
    password: string,
    audit: IAuditContext,
    wrong: () => AppException,
  ): Promise<TUserCredentials> {
    const target: ILockTarget = {
      email: user.email,
      emailHash: LoginAttemptsService.hashEmail(user.email),
      ip: audit.ip ?? UNKNOWN_IP,
      userId: user.id,
      audit,
    };
    const attempt = await this.loginAttempts.begin(target.emailHash, target.ip);
    if (attempt.lockedUntil) {
      throw new TooManyLoginAttemptsException(EApiErrorCode.LoginLocked, attempt.lockedUntil);
    }
    if (attempt.isOverLimit) {
      throw this.temporaryLock.toError(await this.temporaryLock.start(target));
    }

    const account = await this.credentials.findByEmail(user.email);
    if (account === null || !(await argon2.verify(account.passwordHash, password))) {
      const lock = attempt.isLast ? await this.temporaryLock.start(target) : null;
      throw lock?.isStarter ? this.temporaryLock.toError(lock) : wrong();
    }
    // Only a login starts the count again; a right confirmation just is not a wrong try.
    await this.loginAttempts.giveBack(target.emailHash, target.ip);
    return account;
  }
}
