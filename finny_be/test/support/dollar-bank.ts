import { ECashSourceKind } from '@finny/shared';
import { Account } from '@prisma/client';
import { ITestApp } from './app';

export interface IDollarBank {
  account: Account;
  fundSourceId: string;
}

interface IDollarBankOwner {
  companyId: string;
  bankId: string;
  custodianUserId: string;
}

/**
 * Money a company keeps in dollars: the currency, the account 1122 that follows it and asks for a
 * fund source, and the bank account "Vietcombank USD" on it.
 */
export const openDollarBank = async (
  { prisma }: Pick<ITestApp, 'prisma'>,
  owner: IDollarBankOwner,
  { code, name } = { code: 'VCB-USD', name: 'Vietcombank USD' },
): Promise<IDollarBank> => {
  await prisma.currency.create({ data: { code: 'USD', name: 'Đô la Mỹ', decimals: 2 } });
  const account = await prisma.account.create({
    data: {
      code: '1122',
      name: 'Tiền gửi ngoại tệ',
      level: 1,
      type: 'ASSET',
      balanceNature: 'DEBIT',
      requiresCashSource: true,
      tracksForeignCurrency: true,
      isForeignMonetaryItem: true,
    },
  });
  const { id: fundSourceId } = await prisma.cashSource.create({
    data: {
      ...owner,
      code,
      name,
      kind: ECashSourceKind.Bank,
      accountNumber: '0011007654321',
      currencyCode: 'USD',
      accountId: account.id,
      status: 'ACTIVE',
    },
  });
  return { account, fundSourceId };
};
