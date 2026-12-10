import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { isForeignKeyViolation, uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { CreatePartnerBankAccountDto } from './dto/create-partner-bank-account.dto';
import { UpdatePartnerBankAccountDto } from './dto/update-partner-bank-account.dto';
import {
  IPartnerBankAccountView,
  PARTNER_BANK_ACCOUNT_ORDER,
  PARTNER_BANK_ACCOUNT_VIEW_SELECT,
} from './partner-bank-account.view';
import { partnerMergedError } from './partner-errors';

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

/** An account is written only on a partner that exists and was not merged away. */
const assertPartnerTakesChanges = async (
  tx: Prisma.TransactionClient,
  partnerId: string,
): Promise<void> => {
  const partner = await tx.partner.findUnique({
    where: { id: partnerId },
    select: { status: true },
  });
  if (!partner) {
    throw new NotFoundException('Partner not found');
  }
  if (partner.status === EPartnerStatus.Merged) {
    throw partnerMergedError();
  }
};

/** The default flag leaves the account that had it. */
const clearDefault = async (tx: Prisma.TransactionClient, partnerId: string): Promise<void> => {
  await tx.partnerBankAccount.updateMany({
    where: { partnerId, isDefault: true },
    data: { isDefault: false },
  });
};

@Injectable()
export class PartnerBankAccountsService {
  constructor(private readonly prisma: PrismaService) {}

  /** A merged partner still lists its accounts: the partner kept has copies of them. */
  async findAll(partnerId: string): Promise<IPartnerBankAccountView[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id: partnerId },
      select: {
        bankAccounts: {
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
          orderBy: PARTNER_BANK_ACCOUNT_ORDER,
        },
      },
    });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }
    return partner.bankAccounts;
  }

  /**
   * Serializable: the partner's status is read first, and the default flag moves from one account
   * to another in one transaction. Requests that make different accounts the default together
   * queue on the account that had the flag; the partial unique index keeps one default whatever
   * happens.
   */
  async create(
    partnerId: string,
    { isDefault = false, ...fields }: CreatePartnerBankAccountDto,
  ): Promise<IPartnerBankAccountView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        await assertPartnerTakesChanges(tx, partnerId);
        if (isDefault) {
          await clearDefault(tx, partnerId);
        }
        return tx.partnerBankAccount.create({
          data: { ...fields, partnerId, isDefault },
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
        });
      });
    } catch (error) {
      throw toAccountWriteError(error);
    }
  }

  /**
   * Serializable, as `create`. An account made inactive stops being the default. Making an
   * inactive account the default is refused, unless the same change makes it active again.
   */
  async update(
    partnerId: string,
    accountId: string,
    { isDefault, isActive, ...fields }: UpdatePartnerBankAccountDto,
  ): Promise<IPartnerBankAccountView> {
    try {
      return await this.prisma.serializable(async (tx) => {
        await assertPartnerTakesChanges(tx, partnerId);
        const current = await tx.partnerBankAccount.findFirst({
          where: { id: accountId, partnerId },
          select: { isDefault: true, isActive: true },
        });
        if (!current) {
          throw accountNotFound();
        }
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
        return tx.partnerBankAccount.update({
          where: { id: accountId },
          data: { ...fields, isActive: nextIsActive, isDefault: nextIsDefault },
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
        });
      });
    } catch (error) {
      throw toAccountWriteError(error);
    }
  }

  /** Serializable: the partner's status is read first. A default account leaves no default. */
  async remove(partnerId: string, accountId: string): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      await assertPartnerTakesChanges(tx, partnerId);
      const { count } = await tx.partnerBankAccount.deleteMany({
        where: { id: accountId, partnerId },
      });
      if (count === 0) {
        throw accountNotFound();
      }
    });
  }
}
