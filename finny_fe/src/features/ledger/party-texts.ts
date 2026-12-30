import type { IPartyBalanceRow } from '@finny/shared';
import type { TFunction } from 'i18next';

// What a row of "Số dư theo đối tượng" is called, on screen and on paper alike.

export const getPartyRowKey = ({ party, payrollMasked }: IPartyBalanceRow): string => {
  if (party) return `${party.kind}-${party.id}`;
  return payrollMasked ? 'masked' : 'none';
};

/**
 * Who the row is of: "DT00125 Công ty TNHH Vật tư Minh An". A reader who does not see pay gets one row
 * for every employee, without a name (QT-59 d).
 */
export const getPartyText = (
  { party, payrollMasked }: IPartyBalanceRow,
  t: TFunction<'ledger'>,
): string => {
  if (payrollMasked) return t('payrollMasked');
  return party
    ? t('partyBalances.party', { code: party.code, name: party.name })
    : t('partyBalances.noParty');
};
