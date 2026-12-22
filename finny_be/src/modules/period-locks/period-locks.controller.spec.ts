import { ALLOW_INACTIVE_COMPANY_KEY } from '../../common/decorators/allow-inactive-company.decorator';
import { PeriodLocksController } from './period-locks.controller';

type TRoute = 'checkLedger' | 'lock' | 'reopen';

/** The metadata of a route, read from its handler as the guard reads it. */
const allowsInactive = (route: TRoute): unknown => {
  const handler: unknown = Object.getOwnPropertyDescriptor(
    PeriodLocksController.prototype,
    route,
  )?.value;
  return Reflect.getMetadata(ALLOW_INACTIVE_COMPANY_KEY, handler as object);
};

describe('PeriodLocksController and an inactive company (FIN-01 QT-16.2)', () => {
  it('E37: "Kiểm tra sổ" still runs: it is an action of View, not a change of the books', () => {
    expect(allowsInactive('checkLedger')).toBe(true);
  });

  it('R10: locking and reopening stay refused', () => {
    expect(allowsInactive('lock')).toBeUndefined();
    expect(allowsInactive('reopen')).toBeUndefined();
  });
});
