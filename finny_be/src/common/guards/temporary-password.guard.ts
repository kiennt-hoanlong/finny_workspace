import { EApiErrorCode } from '@finny/shared';
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_TEMPORARY_PASSWORD_KEY } from '../decorators/allow-temporary-password.decorator';
import { AppException } from '../exceptions/app.exception';
import { IAuthUser } from '../interfaces/auth-user.interface';

/**
 * Someone signed in with a temporary password has to change it before anything else opens
 * (FIN-01 QT-04 c). Runs after the JWT guard; a public route has no user and passes. Someone who
 * resigned everywhere is not asked to: `ResignedGuard`, further on, decides alone for them.
 */
@Injectable()
export class TemporaryPasswordGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<{ user?: IAuthUser }>();
    if (!user?.mustChangePassword || user.hasResigned) {
      return true;
    }
    const isAllowed = this.reflector.getAllAndOverride<boolean | undefined>(
      ALLOW_TEMPORARY_PASSWORD_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (isAllowed) {
      return true;
    }
    throw new AppException(
      HttpStatus.FORBIDDEN,
      EApiErrorCode.PasswordChangeRequired,
      'Change the temporary password first',
    );
  }
}
