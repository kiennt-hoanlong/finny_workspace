import { EPartnerKind } from '@finny/shared';

/**
 * The body of `POST /partners` with what the rules of a partner need and the test is not about:
 * a customer when it names no role (UC 4.2 step 3), and foreign when it is an organization with
 * no tax code (QT-04), which keeps a tax code out of the duplicate signals of a test.
 */
export const partnerBody = (body: Record<string, unknown>): Record<string, unknown> => ({
  ...('isCustomer' in body || 'isSupplier' in body ? {} : { isCustomer: true }),
  ...(body.kind === EPartnerKind.Individual || 'taxCode' in body || 'isForeign' in body
    ? {}
    : { isForeign: true }),
  ...body,
});
