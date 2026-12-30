import { EApiErrorCode, EPartnerKind, EPartnerStatus, FOREIGN_BANK_CODE } from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import {
  isForeignKeyViolation,
  isUniqueViolation,
  uniqueViolationFields,
} from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { CreatePartnerBankAccountDto } from './dto/create-partner-bank-account.dto';
import { UpdatePartnerBankAccountDto } from './dto/update-partner-bank-account.dto';
import { PartnerAuditService } from './partner-audit.service';
import { IBankAccountIdentity, listSameSwiftCodes } from './partner-bank-account.rules';
import {
  IPartnerBankAccountView,
  ISavedPartnerBankAccountView,
  PARTNER_BANK_ACCOUNT_ADDED_ORDER,
  PARTNER_BANK_ACCOUNT_ORDER,
  PARTNER_BANK_ACCOUNT_VIEW_SELECT,
  toAccountView,
} from './partner-bank-account.view';
import { PartnerControlNoticesService } from './partner-control-notices.service';
import { isAlreadySaved, isLeftOut } from './partner-repeats';
import { LIVE_PARTNER } from './partner-scope';
import { PartnerVersionsService } from './partner-versions.service';

const accountTakenError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerBankAccountTaken,
    'The partner already has this account at this bank',
  );

/** The rules the database holds for an account write, as the errors a client reads. */
const toAccountWriteError = (error: unknown): unknown => {
  const fields = uniqueViolationFields(error);
  if (fields.includes('accountNo')) {
    return accountTakenError();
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
 * QT-27.1 d: "Ngân hàng nước ngoài" takes the bank typed in, and only on a partner marked foreign;
 * any other bank of the catalogue takes none. The DTO checked the number against the bank the body
 * names. Returns the columns of the bank typed in.
 */
const foreignBankColumns = async (
  tx: Prisma.TransactionClient,
  bankId: string,
  foreignBank: CreatePartnerBankAccountDto['foreignBank'],
  partnerIsForeign: boolean,
): Promise<{ foreignBankName: string | null; foreignSwiftCode: string | null }> => {
  const bank = await tx.bank.findUnique({ where: { id: bankId }, select: { code: true } });
  if (!bank) {
    throw new BadRequestException('Bank not found');
  }
  if (bank.code !== FOREIGN_BANK_CODE) {
    if (foreignBank) {
      throw new BadRequestException('foreignBank is only for "Ngân hàng nước ngoài"');
    }
    return { foreignBankName: null, foreignSwiftCode: null };
  }
  if (!foreignBank) {
    throw new BadRequestException('foreignBank is required at "Ngân hàng nước ngoài"');
  }
  if (!partnerIsForeign) {
    throw new AppException(
      HttpStatus.UNPROCESSABLE_ENTITY,
      EApiErrorCode.PartnerBankForeignOnly,
      '"Ngân hàng nước ngoài" is for a partner marked foreign',
    );
  }
  return { foreignBankName: foreignBank.name, foreignSwiftCode: foreignBank.swiftCode };
};

/**
 * QT-08: whether the partner has the account already. The bank and the number tell an account, and at
 * a foreign bank the SWIFT code and the number, a code of 8 characters being the one of 11 that ends
 * in XXX.
 */
const isAccountTaken = async (
  tx: Prisma.TransactionClient,
  partnerId: string,
  { bankId, foreignSwiftCode, accountNo }: IBankAccountIdentity,
): Promise<boolean> => {
  const account = await tx.partnerBankAccount.findFirst({
    where: {
      partnerId,
      accountNo,
      ...(foreignSwiftCode === null
        ? { bankId }
        : { foreignSwiftCode: { in: listSameSwiftCodes(foreignSwiftCode) } }),
    },
    select: { id: true },
  });
  return account !== null;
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

const findDefaultId = async (
  tx: Prisma.TransactionClient,
  partnerId: string,
): Promise<string | null> => {
  const account = await tx.partnerBankAccount.findFirst({
    where: { partnerId, isDefault: true },
    select: { id: true },
  });
  return account?.id ?? null;
};

@Injectable()
export class PartnerBankAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PartnerAuditService,
    private readonly entries: PartnerEntriesService,
    private readonly controlNotices: PartnerControlNoticesService,
    private readonly versions: PartnerVersionsService,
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
    return partner.bankAccounts.map((account) => toAccountView(partner.kind, account));
  }

  /**
   * Serializable: the partner's status and accounts are read first, and the default flag moves
   * from one account to another in one transaction. Requests that make different accounts the
   * default together queue on the account that had the flag; the partial unique index keeps one
   * default whatever happens. An account added to a partner without a default, its first one or
   * not, is the default, asked or not (QT-07 b, e); an account a merge copies is not, since a merge
   * writes its accounts itself.
   */
  async create(
    partnerId: string,
    { isDefault: askedDefault = false, foreignBank, ...fields }: CreatePartnerBankAccountDto,
    context: IAuditContext,
  ): Promise<ISavedPartnerBankAccountView> {
    const { bankId, accountNo } = fields;
    const identity = { bankId, accountNo, foreignSwiftCode: foreignBank?.swiftCode ?? null };
    try {
      const { view, noticeIds } = await this.prisma.serializable(async (tx) => {
        const { kind, isForeign } = await this.assertPartnerTakesChanges(tx, partnerId, context);
        const bank = await foreignBankColumns(tx, bankId, foreignBank, isForeign);
        // The unique index knows only the SWIFT code as it was typed.
        if (bank.foreignSwiftCode !== null && (await isAccountTaken(tx, partnerId, identity))) {
          throw accountTakenError();
        }
        const before = await this.audit.readAccounts(tx, partnerId);
        const defaultBeforeId = await findDefaultId(tx, partnerId);
        const isDefault = askedDefault || defaultBeforeId === null;
        if (isDefault && defaultBeforeId !== null) {
          await clearDefault(tx, partnerId);
        }
        const created = await tx.partnerBankAccount.create({
          data: { ...fields, ...bank, partnerId, isDefault },
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
        });
        await this.audit.accountsChanged(tx, context, partnerId, before);
        const { hasPostedEntry, noticeIds: recorded } = await this.recordNotices(tx, context, {
          partnerId,
          addedAccountId: created.id,
          defaultBeforeId,
        });
        return { view: { ...toAccountView(kind, created), hasPostedEntry }, noticeIds: recorded };
      });
      this.controlNotices.dispatch(noticeIds);
      return view;
    } catch (error) {
      // One account added twice at once, to a partner without a default, breaks two rules, and the
      // database names the one whose index was made first. That the partner has the account is told
      // before that another one became the default.
      if (isUniqueViolation(error) && (await isAccountTaken(this.prisma, partnerId, identity))) {
        throw accountTakenError();
      }
      throw toAccountWriteError(error);
    }
  }

  /**
   * Serializable, as `create`. The default flag can be taken off, which leaves no default
   * (QT-27.2 d). Making an inactive account the default is refused, unless the same change makes
   * it active again (QT-07). The default account made inactive hands the flag on (QT-07 c); an
   * account made active again takes it on a partner without a default (QT-07 e), both or neither.
   */
  async update(
    partnerId: string,
    accountId: string,
    { isDefault, isActive, expectedUpdatedAt, ...fields }: UpdatePartnerBankAccountDto,
    context: IAuditContext,
  ): Promise<ISavedPartnerBankAccountView> {
    try {
      const { view, noticeIds } = await this.prisma.serializable(async (tx) => {
        const { kind } = await this.assertPartnerTakesChanges(tx, partnerId, context);
        const before = await this.audit.readAccounts(tx, partnerId);
        const defaultBeforeId = await findDefaultId(tx, partnerId);
        const current = await tx.partnerBankAccount.findFirst({
          where: { id: accountId, partnerId },
          select: PARTNER_BANK_ACCOUNT_VIEW_SELECT,
        });
        if (!current) {
          return this.versions.refuseMissingAccount(tx, accountId, context);
        }
        const flags = { isDefault, isActive };
        const isSaved = isAlreadySaved(current, { ...fields, ...flags });
        const sentFrom = { expectedUpdatedAt, context };
        // "Ngừng dùng", "Dùng lại" and "Đặt làm mặc định" send their flag alone.
        if (isLeftOut(fields)) {
          await this.versions.assertAccountMove(tx, current, flags, sentFrom);
        } else {
          await this.versions.assertAccountFresh(tx, current, sentFrom, isSaved);
        }
        if (isSaved) {
          // The same press sent again is answered alike, and tells nobody twice.
          const isInBooks = await this.entries.hasPostedEntry(tx, partnerId);
          return {
            view: { ...toAccountView(kind, current), hasPostedEntry: isInBooks },
            noticeIds: [],
          };
        }
        const nextIsActive = isActive ?? current.isActive;
        if (isDefault === true && !nextIsActive) {
          throw new AppException(
            HttpStatus.CONFLICT,
            EApiErrorCode.PartnerBankAccountInactive,
            'An inactive account cannot be the default',
          );
        }
        const isBackWithoutDefault = nextIsActive && !current.isActive && defaultBeforeId === null;
        const nextIsDefault =
          isBackWithoutDefault || (nextIsActive && (isDefault ?? current.isDefault));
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
        const { hasPostedEntry, noticeIds: recorded } = await this.recordNotices(tx, context, {
          partnerId,
          addedAccountId: null,
          defaultBeforeId,
        });
        return { view: { ...toAccountView(kind, updated), hasPostedEntry }, noticeIds: recorded };
      });
      this.controlNotices.dispatch(noticeIds);
      return view;
    } catch (error) {
      throw toAccountWriteError(error);
    }
  }

  /**
   * Serializable: the partner's status is read first. The default account removed hands the flag
   * on (QT-07 c).
   */
  async remove(partnerId: string, accountId: string, context: IAuditContext): Promise<void> {
    const noticeIds = await this.prisma.serializable(async (tx) => {
      await this.assertPartnerTakesChanges(tx, partnerId, context);
      const before = await this.audit.readAccounts(tx, partnerId);
      const defaultBeforeId = await findDefaultId(tx, partnerId);
      const removed = await tx.partnerBankAccount.findFirst({
        where: { id: accountId, partnerId },
        select: { isDefault: true },
      });
      if (!removed) {
        await this.versions.assertAccountDeletedByCaller(tx, accountId, context);
        return [];
      }
      await tx.partnerBankAccount.delete({ where: { id: accountId } });
      if (removed.isDefault) {
        await handDefaultOn(tx, partnerId);
      }
      await this.audit.accountsChanged(tx, context, partnerId, before);
      const change = { partnerId, addedAccountId: null, defaultBeforeId };
      return (await this.recordNotices(tx, context, change)).noticeIds;
    });
    this.controlNotices.dispatch(noticeIds);
  }

  /**
   * An account is written only on a partner that exists and was not merged away. Returns its kind,
   * which decides how the account is shown (QT-34), and whether it is marked foreign (QT-27.1 d).
   */
  private async assertPartnerTakesChanges(
    tx: Prisma.TransactionClient,
    partnerId: string,
    context: IAuditContext,
  ): Promise<{ kind: EPartnerKind; isForeign: boolean }> {
    const partner = await tx.partner.findUnique({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: { status: true, kind: true, isForeign: true },
    });
    if (!partner) {
      return this.versions.refuseMissingPartner(tx, partnerId, context);
    }
    if (partner.status === EPartnerStatus.Merged) {
      throw await this.versions.mergedPartnerError(tx, partnerId);
    }
    return { kind: partner.kind, isForeign: partner.isForeign };
  }

  /** QT-27.3 a: the CEOs learn at once of a change to a partner that is in the books. */
  private async recordNotices(
    tx: Prisma.TransactionClient,
    context: IAuditContext,
    change: { partnerId: string; addedAccountId: string | null; defaultBeforeId: string | null },
  ): Promise<{ hasPostedEntry: boolean; noticeIds: string[] }> {
    const hasPostedEntry = await this.entries.hasPostedEntry(tx, change.partnerId);
    if (!hasPostedEntry) {
      return { hasPostedEntry, noticeIds: [] };
    }
    const noticeIds = await this.controlNotices.recordBankAccountChanged(tx, {
      ...change,
      actorId: context.actorId,
      changedAt: new Date(),
      defaultAfterId: await findDefaultId(tx, change.partnerId),
    });
    return { hasPostedEntry, noticeIds };
  }
}
