import { EAccountDueDateSource, partnerRolesForAccount } from '@finny/shared';

const { PaymentTermReceivable, PaymentTermPayable, ...otherSources } = EAccountDueDateSource;

describe('partnerRolesForAccount (FIN-03 QT-33 a, UC 4.4 bước 3)', () => {
  it('picks "Khách hàng" where the due date follows the receivable days, as on 131', () => {
    expect(partnerRolesForAccount(PaymentTermReceivable)).toEqual({
      isCustomer: true,
      isSupplier: false,
    });
  });

  it('picks "Nhà cung cấp" where it follows the payable days, as on 331', () => {
    expect(partnerRolesForAccount(PaymentTermPayable)).toEqual({
      isCustomer: false,
      isSupplier: true,
    });
  });

  // Any other account, one that also starts with 131 or 331 included: the user chooses.
  it.each([...Object.values(otherSources), null])('picks no role for the source %s', (source) => {
    expect(partnerRolesForAccount(source)).toBeNull();
  });
});
