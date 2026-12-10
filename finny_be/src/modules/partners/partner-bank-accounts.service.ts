import { EApiErrorCode, EPartnerKind, EPartnerStatus } from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { CreatePartnerBankAccountDto } from './dto/create-partner-bank-account.dto';
import { UpdatePartnerBankAccountDto } from './dto/update-partner-bank-account.dto';
import { PartnerAuditService } from './partner-audit.service';
import {
  IPartnerBankAccountView,
  PARTNER_BANK_ACCOUNT_ADDED_ORDER,
  PARTNER_BANK_ACCOUNT_ORDER,
  PARTNER_BANK_ACCOUNT_VIEW_SELECT,
  maskAccountOf,
} from './partner-bank-account.view';
import { assertUnchangedSince, partnerMergedError } from './partner-errors';
import { LIVE_PARTNER } from './partner-scope';

const accountNotFound = (): NotFoundException => new NotFoundException('Bank account not found');

/** The rules the database holds for an account write, as the errors a client reads. */
const toAccountWriteError = (error: unknown): unknown => {
  const fields = uniqueViolationFields(error);
  if (fields.includes('accountNo')) {
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.PartnerBankAccountTaken,
      'The partner already has this account at this bank',
    );
  }
  if (fields.length > 0) {
    // The index that keeps one default account: another request made another account the
    // default at the same moment. Nothing was written; the client may try again.
    return new AppException(
      HttpStatus.CONFLICT,
      EApiErrorCode.Conflict,
      'Another account became the default at the same time',
    );
  }
  if (isForeignKeyViolation(error, 'bankId')) {
    return new BadRequestException('Bank not found');
  }
  return error;
};

/**
 * An account is written only on a partner that exists and was not merged away. Returns its kind,
 * which decides how the account is shown (QT-34).
 */
const assertPartnerTakesChanges = async (
  tx: Prisma.TransactionClient,
  partnerId: string,
): Promise<EPartnerKind> => {
  const partner = await tx.partner.findUnique({
    where: { id: partnerId, ...LIVE_PARTNER },
    select: { status: true, kind: true },
  });
  if (!partner) {
    throw new NotFoundException('Partner not found');
  }
  if (partner.status === EPartnerStatus.Merged) {
    throw partnerMergedError();
  }
  return partner.kind;
};

/** The default flag leaves the account that had it (QT-07 a). */
const clearDefault = async (tx: Prisma.TransactionClient, partnerId: string): Promise<void> => {
  await tx.partnerBankAccount.updateMany({
    where: { partnerId, isDefault: true },
    data: { isDefault: false },
  });
};

/**
 * QT-07 c and d: once the default account is removed or made inactive, the active account added
 * first takes the flag. With no active account left, the partner has no default.
 */
const handDefaultOn = async (tx: Prisma.TransactionClient, partnerId: string): Promise<void> => {
  const next = await tx.partnerBankAccount.findFirst({
    where: { partnerId, isActive: true },
    orderBy: PARTNER_BANK_ACCOUNT_ADDED_ORDER,
    select: { id: true },
  });
  if (next) {
    await tx.partnerBankAccount.update({ where: { id: next.id }, data: { isDefault: true } });
  }
};

@Injectable()
export class PartnerBankAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PartnerAuditService,
  ) {}

  /** A merged partner still lists its accounts: the partner kept has copies of them. */
  async findAll(partnerId: string): Promise<IPartnerBankAccountView[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: {
        kind: true,
        bankAccounts: {
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
          orderBy: PARTNER_BANK_ACCOUNT_ORDER,
        },
      },
    });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }
    return partner.bankAccounts.map((account) => maskAccountOf(partner.kind, account));
  }

  /**
   * Serializable: the partner's status and accounts are read first, and the default flag moves
   * from one account to another in one transaction. Requests that make different accounts the
   * default together queue on the account that had the flag; the partial unique index keeps one
   * default whatever happens. The partner's first account is the default, asked or not (QT-07 b);
   * an account a merge copies is not, since a merge writes its accounts itself.
   */
  async create(
    partnerId: string,
    { isDefault: askedDefault = false, ...fields }: CreatePartnerBankAccountDto,
    context: IAuditContext,
  ): Promise<IPartnerBankAccountView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const kind = await assertPartnerTakesChanges(tx, partnerId);
        const before = await this.audit.readAccounts(tx, partnerId);
        const anyAccount = await tx.partnerBankAccount.findFirst({
          where: { partnerId },
          select: { id: true },
        });
        const isDefault = askedDefault || anyAccount === null;
        if (isDefault && anyAccount !== null) {
          await clearDefault(tx, partnerId);
        }
        const created = await tx.partnerBankAccount.create({
          data: { ...fields, partnerId, isDefault },
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
        });
        await this.audit.accountsChanged(tx, context, partnerId, before);
        return maskAccountOf(kind, created);
      });
    } catch (error) {
      throw toAccountWriteError(error);
    }
  }

  /**
   * Serializable, as `create`. The default flag can be taken off, which leaves no default
   * (QT-27.2 d). Making an inactive account the default is refused, unless the same change makes
   * it active again (QT-07). The default account made inactive hands the flag on (QT-07 c).
   */
  async update(
    partnerId: string,
    accountId: string,
    { isDefault, isActive, expectedUpdatedAt, ...fields }: UpdatePartnerBankAccountDto,
    context: IAuditContext,
  ): Promise<IPartnerBankAccountView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const kind = await assertPartnerTakesChanges(tx, partnerId);
        const before = await this.audit.readAccounts(tx, partnerId);
        const current = await tx.partnerBankAccount.findFirst({
          where: { id: accountId, partnerId },
          select: { isDefault: true, isActive: true, updatedAt: true },
        });
        if (!current) {
          throw accountNotFound();
        }
        assertUnchangedSince(current.updatedAt, expectedUpdatedAt);
        const nextIsActive = isActive ?? current.isActive;
        if (isDefault === true && !nextIsActive) {
          throw new AppException(
            HttpStatus.CONFLICT,
            EApiErrorCode.PartnerBankAccountInactive,
            'An inactive account cannot be the default',
          );
        }
        const nextIsDefault = nextIsActive && (isDefault ?? current.isDefault);
        if (nextIsDefault && !current.isDefault) {
          await clearDefault(tx, partnerId);
        }
        const updated = await tx.partnerBankAccount.update({
          where: { id: accountId },
          data: { ...fields, isActive: nextIsActive, isDefault: nextIsDefault },
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
        });
        if (current.isDefault && !nextIsActive) {
          await handDefaultOn(tx, partnerId);
        }
        await this.audit.accountsChanged(tx, context, partnerId, before);
        return maskAccountOf(kind, updated);
      });
    } catch (error) {
      throw toAccountWriteError(error);
    }
  }

  /**
   * Serializable: the partner's status is read first. The default account removed hands the flag
   * on (QT-07 c).
   */
  async remove(partnerId: string, accountId: string, context: IAuditContext): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      await assertPartnerTakesChanges(tx, partnerId);
      const before = await this.audit.readAccounts(tx, partnerId);
      const removed = await tx.partnerBankAccount.findFirst({
        where: { id: accountId, partnerId },
        select: { isDefault: true },
      });
      if (!removed) {
        throw accountNotFound();
      }
      await tx.partnerBankAccount.delete({ where: { id: accountId } });
      if (removed.isDefault) {
        await handDefaultOn(tx, partnerId);
      }
      await this.audit.accountsChanged(tx, context, partnerId, before);
    });
  }
}
