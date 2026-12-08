import { EUserRole } from '@finny/shared';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

const contextFor = (user?: { role: EUserRole }): ExecutionContext =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  it('allows when no role is required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(contextFor({ role: EUserRole.User }))).toBe(true);
  });

  it('allows a matching role and rejects others', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([EUserRole.Admin]);
    expect(guard.canActivate(contextFor({ role: EUserRole.Admin }))).toBe(true);
    expect(() => guard.canActivate(contextFor({ role: EUserRole.User }))).toThrow(
      ForbiddenException,
    );
  });
});
