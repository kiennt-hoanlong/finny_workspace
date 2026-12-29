import { EAuditAction, EAuditObjectType, IMisaAccount } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AccountUsabilityService } from '../accounts/account-usability.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { UpdateMisaAccountDto } from './dto/update-misa-account.dto';
import { saveMisaAccountChoice } from './misa-account-choice';
import { misaAccountRefusal } from './misa-account-errors';
import { checkFinnyAccount, namesSeededField } from './misa-account.rules';
import { MISA_ACCOUNT_SELECT, TMisaAccountRow, toMisaAccountView } from './misa-account.view';

/**
 * "Sửa" of a row (FIN-02 UC 4.6 bước 3, 4), the only thing a user changes here (QT-27 b). What the
 * checks read is in the serializable transaction that writes.
 */
@Injectable()
export class MisaAccountWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: AccountUsabilityService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** The order of diagram 26: 3b, 3a, then a row changed since it was read. */
  async update(
    user: IAuthUser,
    id: string,
    dto: UpdateMisaAccountDto,
    context: IAuditContext,
  ): Promise<IMisaAccount> {
    if (namesSeededField(dto)) {
      throw misaAccountRefusal.locked();
    }
    const companyId = workingCompanyOf(user);
    return this.prisma.serializable(async (tx) => {
      const row = await tx.misaAccount.findUnique({ where: { id }, select: MISA_ACCOUNT_SELECT });
      if (!row) {
        throw new NotFoundException('MISA account not found');
      }
      const chart = await this.accounts.readAt(tx, companyId);
      const { account, error } = checkFinnyAccount(row.code, dto.finnyAccountId, chart);
      if (error) {
        throw fieldsRejected([error]);
      }
      await this.assertUnchanged(tx, row, dto.expectedUpdatedAt, user.id);
      const entry = await saveMisaAccountChoice(tx, { row, account, actorId: user.id });
      const saved = await tx.misaAccount.findUniqueOrThrow({
        where: { id },
        select: MISA_ACCOUNT_SELECT,
      });
      await this.auditLog.record(tx, context, entry);
      return toMisaAccountView(saved);
    });
  }

  /** QT-27 b, QT-93 h: adding, stopping or deleting an old MISA account, asked straight. */
  refuseListChange(): never {
    throw misaAccountRefusal.locked();
  }

  /** 2.3 dòng 6: the caller's own save since (MSG-CHUNG-03), or another's (MSG-CHUNG-02). */
  private async assertUnchanged(
    tx: Prisma.TransactionClient,
    row: TMisaAccountRow,
    expectedUpdatedAt: string,
    userId: string,
  ): Promise<void> {
    if (row.updatedAt.getTime() === Date.parse(expectedUpdatedAt)) {
      return;
    }
    const changedAt = row.editedAt ?? row.updatedAt;
    if (row.editedBy?.id === userId) {
      throw misaAccountRefusal.changedByYou([row.code, changedAt.toISOString()]);
    }
    // The row keeps who and when; the line of that save tells the role they did it by.
    const line = await this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.MisaAccount,
      objectId: row.id,
      companyId: null,
      actions: [EAuditAction.Update],
    });
    const role =
      line && line.actorId === row.editedBy?.id
        ? await this.permissions.findRoleOfChange(tx, line)
        : null;
    throw misaAccountRefusal.changed([
      row.code,
      row.editedBy?.name ?? '',
      role ?? '',
      changedAt.toISOString(),
    ]);
  }
}
