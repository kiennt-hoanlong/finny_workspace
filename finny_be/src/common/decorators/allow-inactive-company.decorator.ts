import { SetMetadata } from '@nestjs/common';

export const ALLOW_INACTIVE_COMPANY_KEY = 'allowInactiveCompany';

/**
 * Marks a write that still runs while the working company is inactive (FIN-01 QT-16.3 b): it is
 * about a user account, not about the business data of the company; or it only records that a
 * holder of View looked (FIN-02 "Kiểm tra sổ"); or it makes the company active again (QT-16.2 a).
 */
export const AllowInactiveCompany = (): MethodDecorator =>
  SetMetadata(ALLOW_INACTIVE_COMPANY_KEY, true);
