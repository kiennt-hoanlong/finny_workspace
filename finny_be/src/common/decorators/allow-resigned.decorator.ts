import { SetMetadata } from '@nestjs/common';

export const ALLOW_RESIGNED_KEY = 'allowResigned';

/**
 * Marks the few routes left to someone who resigned at every company (FIN-01 QT-43.4 e): their
 * profile, and the payroll account requests of their own record (owner decision of TASK-1353). On a
 * handler only: a mark on a controller would also open the routes added to it later. A new mark
 * needs the BA's word first, and its line in R50 of test/resigned-access.e2e-spec.ts.
 */
export const AllowResigned = (): MethodDecorator => SetMetadata(ALLOW_RESIGNED_KEY, true);
