import { SetMetadata } from '@nestjs/common';

export const ALLOW_TEMPORARY_PASSWORD_KEY = 'allowTemporaryPassword';

/** Marks the few routes a session opened with a temporary password may still call. */
export const AllowTemporaryPassword = (): MethodDecorator & ClassDecorator =>
  SetMetadata(ALLOW_TEMPORARY_PASSWORD_KEY, true);
