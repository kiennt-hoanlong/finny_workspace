import { EApiErrorCode } from '@finny/shared';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../exceptions/app.exception';
import { TemporaryPasswordGuard } from './temporary-password.guard';

const contextFor = (user?: { mustChangePassword: boolean }): ExecutionContext =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('TemporaryPasswordGuard', () => {
  const reflector = new Reflector();
  const guard = new TemporaryPasswordGuard(reflector);
  const routeIsAllowed = (isAllowed: boolean | undefined): void => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(isAllowed);
  };

  it('lets through a public route and a user with a password of their own', () => {
    routeIsAllowed(undefined);

    expect(guard.canActivate(contextFor())).toBe(true);
    expect(guard.canActivate(contextFor({ mustChangePassword: false }))).toBe(true);
  });

  it('refuses a user with a temporary password, naming the reason', () => {
    routeIsAllowed(undefined);

    let refusal: unknown;
    try {
      guard.canActivate(contextFor({ mustChangePassword: true }));
    } catch (error) {
      refusal = error;
    }

    expect(refusal).toBeInstanceOf(AppException);
    expect(refusal).toMatchObject({ code: EApiErrorCode.PasswordChangeRequired });
  });

  it('lets such a user through on a route marked for it', () => {
    routeIsAllowed(true);

    expect(guard.canActivate(contextFor({ mustChangePassword: true }))).toBe(true);
  });
});
