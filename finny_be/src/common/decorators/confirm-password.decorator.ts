import { SetMetadata } from '@nestjs/common';

export const CONFIRM_PASSWORD_KEY = 'confirmPassword';

/** Marks an action the caller has to confirm with their own password (FIN-01 QT-03b). */
export const ConfirmPassword = (): MethodDecorator => SetMetadata(CONFIRM_PASSWORD_KEY, true);
