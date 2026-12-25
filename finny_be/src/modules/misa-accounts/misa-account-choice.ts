import { EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';

interface IChosenAccount {
  id: string;
  code: string;
}

interface IMisaAccountChoice {
  row: { id: string; finnyAccount: IChosenAccount | null };
  account: IChosenAccount;
  actorId: string;
}

const valuesOf = (account: IChosenAccount | null) => ({
  finnyAccountId: account?.id ?? null,
  finnyAccountCode: account?.code ?? null,
});

/** The line of the log of a row that changes its account. The lookup is shared by the group. */
export const composeMisaAccountEntry = (
  row: IMisaAccountChoice['row'],
  account: IChosenAccount,
): IAuditEntry => ({
  action: EAuditAction.Update,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.MisaAccount,
  objectId: row.id,
  companyId: null,
  before: valuesOf(row.finnyAccount),
  after: valuesOf(account),
});

/**
 * Gives a row its Finny account, with who chose it and when (QT-30 e, g): from the screen of UC 4.6
 * or while typing in old entries. Answers the log line, written last by the caller. The lookup is
 * shared by the group: the line belongs to no company.
 */
export const saveMisaAccountChoice = async (
  tx: Prisma.TransactionClient,
  { row, account, actorId }: IMisaAccountChoice,
): Promise<IAuditEntry> => {
  await tx.misaAccount.update({
    where: { id: row.id },
    data: { finnyAccountId: account.id, editedById: actorId, editedAt: new Date() },
  });
  return composeMisaAccountEntry(row, account);
};
