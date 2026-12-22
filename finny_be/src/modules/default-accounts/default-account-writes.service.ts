import {
  EApiErrorCode,
  EAuditAction,
  ECatalogStatus,
  EDefaultAccountScope,
  EEntryLineRole,
  EEntrySide,
  IDefaultAccount,
  IDefaultAccountInput,
} from '@finny/shared';
import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { AccountLinksService } from '../accounts/account-links.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { VoucherTypeReadsService } from '../voucher-types/voucher-type-reads.service';
import { DefaultAccountReadsService, findDefaultAccountRow } from './default-account-reads.service';
import {
  composeDefaultAccountEntry,
  defaultAccountRefusal,
  toDefaultAccountWriteError,
} from './default-account.errors';
import {
  findAccountConflict,
  findMissingField,
  findStatusConflict,
  findVoucherTypeConflict,
  IDefaultAccountConflict,
} from './default-account.rules';
import { composeDefaultAccountValues, TDefaultAccountRow } from './default-account.view';

type TClient = Prisma.TransactionClient;

const { Active, Inactive } = ECatalogStatus;

const refuse = (conflict: IDefaultAccountConflict | null): void => {
  if (conflict) {
    throw defaultAccountRefusal(conflict);
  }
};

type TFilledInput = IDefaultAccountInput & {
  lineRole: EEntryLineRole;
  side: EEntrySide;
  accountId: string;
};

/** 3b: the row with its required fields, or the refusal naming the first empty one. */
const requireFields = (input: IDefaultAccountInput): TFilledInput => {
  const { lineRole, side, accountId } = input;
  if (lineRole !== null && side !== null && accountId !== null) {
    return { ...input, lineRole, side, accountId };
  }
  throw defaultAccountRefusal(
    findMissingField(input) ?? { code: EApiErrorCode.DefaultAccountFieldRequired, mentions: [] },
  );
};

/** The columns of a row as saved. */
const composeData = (input: TFilledInput, companyId: string) => ({
  companyId: input.scope === EDefaultAccountScope.Company ? companyId : null,
  voucherTypeId: input.voucherTypeId,
  transactionKind: input.transactionKind,
  lineRole: input.lineRole,
  side: input.side,
  accountId: input.accountId,
});

/**
 * "Thêm", "Sửa", "Ngừng dùng" and "Dùng lại" (UC 4.12 bước 2 đến 6). There is no delete. The
 * unique index on the scope, nulls equal, settles two saves of one combination (E16).
 */
@Injectable()
export class DefaultAccountWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly reads: DefaultAccountReadsService,
    private readonly accounts: AccountLinksService,
    private readonly voucherTypes: VoucherTypeReadsService,
  ) {}

  /** Bước 3: saved Đang dùng. */
  async create(input: IDefaultAccountInput, context: IAuditContext): Promise<IDefaultAccount> {
    const companyId = workingCompanyOf(context);
    const id = await this.saving(async (tx) => {
      const filled = requireFields(input);
      await this.assertSavable(tx, filled, companyId, null);
      const data = composeData(filled, companyId);
      const created = await tx.defaultAccount.create({
        data: { ...data, status: Active },
        select: { id: true },
      });
      await this.auditLog.record(
        tx,
        context,
        composeDefaultAccountEntry(
          EAuditAction.Create,
          created.id,
          data.companyId,
          null,
          composeDefaultAccountValues(data),
        ),
      );
      return created.id;
    });
    return this.reads.findOne(id, companyId);
  }

  /** Bước 6: every field; the status stays (QT-93 g). */
  async update(
    id: string,
    input: IDefaultAccountInput,
    context: IAuditContext,
  ): Promise<IDefaultAccount> {
    const companyId = workingCompanyOf(context);
    await this.saving(async (tx) => {
      const row = await findDefaultAccountRow(tx, id, companyId);
      const filled = requireFields(input);
      await this.assertSavable(tx, filled, companyId, row);
      const data = composeData(filled, companyId);
      await tx.defaultAccount.update({ where: { id }, data });
      await this.auditLog.record(
        tx,
        context,
        composeDefaultAccountEntry(
          EAuditAction.Update,
          id,
          data.companyId,
          composeDefaultAccountValues(row),
          composeDefaultAccountValues(data),
        ),
      );
    });
    return this.reads.findOne(id, companyId);
  }

  /** Bước 5, after the question of QT-93 d. */
  deactivate(id: string, context: IAuditContext): Promise<IDefaultAccount> {
    return this.move(id, Active, Inactive, context);
  }

  /** Bước 5: no question first. */
  reactivate(id: string, context: IAuditContext): Promise<IDefaultAccount> {
    return this.move(id, Inactive, Active, context);
  }

  /** QT-93 e: a second command finds the row moved and changes nothing. */
  private async move(
    id: string,
    from: ECatalogStatus,
    to: ECatalogStatus,
    context: IAuditContext,
  ): Promise<IDefaultAccount> {
    const companyId = workingCompanyOf(context);
    await this.prisma.serializable(async (tx) => {
      const row = await findDefaultAccountRow(tx, id, companyId);
      refuse(findStatusConflict(row.status, from));
      await tx.defaultAccount.update({ where: { id }, data: { status: to } });
      await this.auditLog.record(
        tx,
        context,
        composeDefaultAccountEntry(
          EAuditAction.Update,
          id,
          row.companyId,
          { status: from },
          { status: to },
        ),
      );
    });
    return this.reads.findOne(id, companyId);
  }

  private async saving<T>(work: (tx: TClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.serializable(work);
    } catch (error) {
      throw toDefaultAccountWriteError(error);
    }
  }

  /** QT-04 and QT-02 b on the account and the voucher type. 3a is the index's. */
  private async assertSavable(
    tx: TClient,
    input: TFilledInput,
    companyId: string,
    current: TDefaultAccountRow | null,
  ): Promise<void> {
    const [account] = await this.accounts.findLinkFacts(tx, [input.accountId]);
    if (!account) {
      throw new BadRequestException('Unknown account');
    }
    refuse(
      findAccountConflict(input.scope, companyId, {
        code: account.code,
        companyId: account.companyId,
        isActive: account.isActive,
        isKept: account.id === current?.accountId,
      }),
    );
    if (input.voucherTypeId === null) {
      return;
    }
    const voucherType = await this.voucherTypes.findLinkFact(tx, input.voucherTypeId);
    if (!voucherType) {
      throw new BadRequestException('Unknown voucher type');
    }
    refuse(
      findVoucherTypeConflict({
        ...voucherType,
        isKept: input.voucherTypeId === current?.voucherTypeId,
      }),
    );
  }
}

/** The guard lets a write through only with a working company; this keeps the type honest. */
const workingCompanyOf = ({ companyId }: IAuditContext): string => {
  if (companyId === null) {
    throw new ForbiddenException('No working company');
  }
  return companyId;
};
