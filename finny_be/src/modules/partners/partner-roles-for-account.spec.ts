import { partnerRolesForAccount } from '@finny/shared';

const customer = { isCustomer: true, isSupplier: false };
const supplier = { isCustomer: false, isSupplier: true };

describe('partnerRolesForAccount (FIN-03 QT-33 a, UC 4.4 bước 3)', () => {
  it.each([
    ['131', customer],
    ['1311', customer],
    ['331', supplier],
    ['3311', supplier],
  ])('picks the roles of a partner created on a line of account %s', (account, roles) => {
    expect(partnerRolesForAccount(account)).toEqual(roles);
  });

  // Another account: no role picked, the user chooses. 1331 and 3331 only start like 131 and 331.
  it.each(['642', '1331', '3331', '13'])('picks no role on a line of account %s', (account) => {
    expect(partnerRolesForAccount(account)).toBeNull();
  });
});
