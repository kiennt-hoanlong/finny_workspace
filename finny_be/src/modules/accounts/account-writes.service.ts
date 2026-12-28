import {
  ACCOUNT_TRACKING_FIELDS,
  ALWAYS_POSTABLE_ACCOUNT_CODE,
  composePermissionCode,
  EAccountScope,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  ECatalogStatus,
  EManualControlLevel,
  EPermissionAction,
  ERegulationTopic,
  hasPermission,
  IAccountRaisePreview,
  isLooserControlLevel,
  TAccountTracking,
} from '@finny/shared';
import { ForbiddenException, HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { diffFields } from '../../common/rules/diff-fields';
import { collectSubtree } from '../../common/rules/tree';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { lockRow, writeBehindRowLock } from '../../database/row-lock';
import { PermissionsService } from '../access-control/permissions.service';
import { RegulationReadsService } from '../accounting-regulations/regulation-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import {
  passwordConfirmationRequiredError,
  PasswordConfirmationService,
} from '../auth/password-confirmation.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { UsersService } from '../users/users.service';
import { composeAccountEntry, composeRaisedEntry, composeUpdateEntries } from './account-audit';
import { findParentCashUse } from './account-cash-use.rules';
import { AccountCashUseService } from './account-cash-use.service';
import { AccountControlNoticesService } from './account-control-notices.service';
import {
  accountCodeOwnedByCompanyError,
  accountCodePrefixError,
  accountCodeTakenError,
  accountControlLooserError,
  accountParentHasEntriesError,
  accountParentNotActiveError,
  accountParentRequiredError,
  accountPolicyChangeDeniedError,
  accountRegulationMissingError,
  accountSharedUnderOwnError,
} from './account-errors';
import { AccountReadsService, workingCompanyOf } from './account-reads.service';
import { decidePostingLock, findRegulationCompanyId } from './account-regulation.rules';
import { AccountVersionsService } from './account-versions.service';
import {
  findRaisedChildren,
  hasParentCodePrefix,
  inheritReportAttributes,
  inheritTracking,
  splitRaisedCodes,
} from './account.rules';
import { ACCOUNT_SELECT, IAccountViewRow, TAccountRow, visibleAt } from './account.view';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

const NO_TRACKING = Object.fromEntries(
  ACCOUNT_TRACKING_FIELDS.map((field) => [field, false]),
) as TAccountTracking;

const PARENT_SELECT = {
  ...ACCOUNT_SELECT,
  company: { select: { name: true } },
} as const satisfies Prisma.AccountSelect;

type TParentRow = Prisma.AccountGetPayload<{ select: typeof PARENT_SELECT }>;

/** What finding the children a level raises reads of every account. */
const RAISE_SELECT = {
  id: true,
  code: true,
  parentId: true,
  companyId: true,
  manualControlLevel: true,
} as const satisfies Prisma.AccountSelect;

const CHANGE_POLICY = composePermissionCode(EAuditModule.Fin02, EPermissionAction.ChangePolicy);

/**
 * Whether the caller holds "Đổi chính sách" at a company, what a refusal calls that company (3c),
 * and the role the control notice names when they do (issue #6).
 */
interface IPolicyRight {
  mayChange: boolean;
  companyName: string;
  roleName: string;
}

/** QT-63 f: at Hoàn Long for a shared account, at the working company for one of its own. */
interface IPolicyRights {
  shared: IPolicyRight;
  own: IPolicyRight;
}

/** Who sent a request, and the path it asked for: a refusal of 3c is logged under it. */
interface IAccountRequest {
  audit: IAuditContext;
  path: string;
}

/** The children a new level raised (QT-81 c), and a log line each. */
interface IRaised {
  accounts: { code: string; companyId: string | null }[];
  entries: IAuditEntry[];
}

const FIN02_VIEW = composePermissionCode(EAuditModule.Fin02, EPermissionAction.View);
const FIN02_UPDATE = composePermissionCode(EAuditModule.Fin02, EPermissionAction.Update);

/** The right that counts for an account: a shared one belongs to no company. */
const policyFor = (rights: IPolicyRights, account: { companyId: string | null }): IPolicyRight =>
  account.companyId === null ? rights.shared : rights.own;

/** 3c: a level other than the one it starts from needs "Đổi chính sách" (QT-81). */
const assertPolicyRight = ({ mayChange, companyName }: IPolicyRight): void => {
  if (!mayChange) {
    throw accountPolicyChangeDeniedError(companyName);
  }
};

/** 3b: a child is never looser than its parent (QT-81). */
const assertNotLooser = (
  level: EManualControlLevel,
  parent: { manualControlLevel: EManualControlLevel } | null,
): void => {
  if (parent && isLooserControlLevel(level, parent.manualControlLevel)) {
    throw accountControlLooserError();
  }
};

/**
 * "Thêm tài khoản con" and "Sửa" (FIN-02 UC 4.2). The checks that read other accounts run in
 * the serializable transaction that writes: two requests that would break QT-05 together cannot
 * both pass them (E09, E10).
 */
@Injectable()
export class AccountWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: AccountReadsService,
    private readonly permissions: PermissionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
    private readonly notices: AccountControlNoticesService,
    private readonly users: UsersService,
    private readonly regulations: RegulationReadsService,
    private readonly passwordConfirmation: PasswordConfirmationService,
    private readonly cashUse: AccountCashUseService,
    private readonly usage: CatalogueUsageService,
    private readonly versions: AccountVersionsService,
  ) {}

  create(
    dto: CreateAccountDto,
    user: IAuthUser,
    request: IAccountRequest,
  ): Promise<IAccountViewRow> {
    return this.loggingPolicyRefusal(request, () => this.saveNew(dto, user, request.audit));
  }

  update(
    id: string,
    dto: UpdateAccountDto,
    user: IAuthUser,
    request: IAccountRequest,
    confirmPassword?: string,
  ): Promise<IAccountViewRow> {
    return this.loggingPolicyRefusal(request, () =>
      this.saveChanges(id, dto, user, request.audit, confirmPassword),
    );
  }

  /**
   * FIN-02 mục 2.3 dòng 14: a request refused by 3c leaves a "Bị từ chối" line, like the one of the
   * guard. Around all of its work: a transaction is over by then, however often it ran.
   */
  private async loggingPolicyRefusal<T>(
    { audit, path }: IAccountRequest,
    work: () => Promise<T>,
  ): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof AppException && error.code === EApiErrorCode.AccountPolicyChangeDenied) {
        await this.auditLog.recordRejection(audit, {
          path,
          attempted: CHANGE_POLICY,
          reason: EAuditRejectionReason.MissingPermission,
          module: EAuditModule.Fin02,
        });
      }
      throw error;
    }
  }

  private async saveNew(
    dto: CreateAccountDto,
    user: IAuthUser,
    context: IAuditContext,
  ): Promise<IAccountViewRow> {
    const companyId = workingCompanyOf(user);
    const rights = await this.readPolicyRights(user, companyId);
    const ownerId = dto.scope === EAccountScope.Shared ? null : companyId;
    const save = async (
      tx: Prisma.TransactionClient,
      askTheBooks: (parent: TParentRow) => Promise<void>,
    ): Promise<string> => {
      // In the order of the flowchart of UC 4.2: 4a to 4g, 4d1, 4d, 4e.
      const { data, parent } = await this.composeNewAccount(tx, dto, companyId, rights, context);
      if (parent) {
        await this.assertNoCashSource(tx, parent, ownerId, user);
        await askTheBooks(parent);
      }
      const hasRegulation = await this.regulations.hasTopic(
        tx,
        findRegulationCompanyId(ownerId, (await this.findRootCompany(tx)).id),
        ERegulationTopic.Account,
      );
      // 4e: warned first; either button sends it again and it is saved (QT-12).
      if (!hasRegulation && !dto.acknowledgeMissingRegulation) {
        throw accountRegulationMissingError();
      }
      const created = await tx.account.create({ data, select: ACCOUNT_SELECT });
      // QT-85: only "Vẫn lưu" without a regulation goes in the exception report.
      const isSavedAnyway = !hasRegulation && dto.isDeclaringRegulation !== true;
      await this.auditLog.record(
        tx,
        context,
        composeAccountEntry(EAuditAction.Create, created, null, {
          ...created,
          ...(isSavedAnyway && { savedWithoutRegulation: true }),
        }),
      );
      return created.id;
    };
    try {
      const id = await this.saveBehindParent(dto, ownerId, save);
      return await this.reads.findOne(user, id);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw accountCodeTakenError(dto.code);
      }
      throw error;
    }
  }

  private async saveChanges(
    id: string,
    dto: UpdateAccountDto,
    user: IAuthUser,
    context: IAuditContext,
    confirmPassword?: string,
  ): Promise<IAccountViewRow> {
    const companyId = workingCompanyOf(user);
    const rights = await this.readPolicyRights(user, companyId);
    const isLevelChangeAsked = await this.checkBeforePassword(id, dto, companyId, rights, context);
    // Mục 2.3 dòng 13: once for the save, whichever of the two asks for it (issue #81). Outside the
    // transaction, which may run again: a wrong password must be counted once.
    const isConfirmed = isLevelChangeAsked || dto.postingLocked === false;
    if (isConfirmed) {
      await this.passwordConfirmation.confirm(user, confirmPassword, context);
    }
    // Read before the transaction: it calls nothing outside the database it may run again on.
    const actor = await this.users.findOne(user.id);
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const account = await this.versions.findRow(tx, id, companyId, context);
      // Again: another save may have come while the password was checked.
      await this.versions.assertUnchanged(tx, account, dto.expectedUpdatedAt, context);
      const lock = await this.decideLock(tx, user, account, dto);
      const parent = await this.findParent(tx, account.parentId, companyId, context);
      const level = dto.manualControlLevel ?? account.manualControlLevel;
      const isLevelChanged = level !== account.manualControlLevel;
      assertNotLooser(level, parent);
      const policy = policyFor(rights, account);
      if (isLevelChanged) {
        assertPolicyRight(policy);
      }
      // Someone else changed the level after it was read above: this save would put it back.
      if (isLevelChanged && !isConfirmed) {
        throw passwordConfirmationRequiredError();
      }
      const asked = Object.fromEntries(
        ACCOUNT_TRACKING_FIELDS.map((field) => [field, dto[field] ?? account[field]]),
      );
      const tracking = inheritTracking(parent ?? NO_TRACKING, asked);
      const fields = {
        name: dto.name ?? account.name,
        nameEn: dto.nameEn === undefined ? account.nameEn : dto.nameEn,
        ...tracking,
        isForeignMonetaryItem: dto.isForeignMonetaryItem ?? account.isForeignMonetaryItem,
        postingLocked: lock.kind === 'NONE' ? account.postingLocked : lock.kind === 'LOCK',
        ...(lock.kind === 'UNLOCK' && { unlockRegulationId: lock.regulation.id }),
        ...(lock.kind === 'LOCK' && { unlockRegulationId: null }),
      };
      const changes = composeUpdateEntries(account, fields, level);
      // A new version without a line of its own would be told as the save before it.
      if (changes.length === 0) {
        return [];
      }
      await tx.account.update({ where: { id }, data: { ...fields, manualControlLevel: level } });
      const raised = isLevelChanged
        ? await this.raiseChildren(tx, account, level)
        : { accounts: [], entries: [] };
      const entries = [
        ...(await this.cascadeTracking(tx, account, tracking)),
        ...changes,
        ...raised.entries,
      ];
      const ids = isLevelChanged
        ? await this.notices.recordLevelChanged(tx, {
            companyId: account.companyId,
            actorId: user.id,
            actorName: actor.name,
            actorRole: policy.roleName,
            changedAt: new Date(),
            accountCode: account.code,
            before: account.manualControlLevel,
            after: level,
            raised: raised.accounts,
          })
        : [];
      const unlockedIds =
        lock.kind === 'UNLOCK'
          ? await this.notices.recordUnlocked(tx, {
              companyId: account.companyId,
              actorId: user.id,
              actor: await this.permissions.composeActorLabel(tx, user.id, companyId, FIN02_UPDATE),
              accountCode: account.code,
              regulationCompanyName: lock.regulation.companyName,
            })
          : [];
      await this.auditLog.record(tx, context, entries);
      return [...ids, ...unlockedIds];
    });
    this.notices.dispatch(noticeIds);
    return this.reads.findOne(user, id);
  }

  /**
   * Luồng sửa 3a, the version (mục 2.3 dòng 6), 3b, 3c, before the password is asked: a save that
   * would be refused anyway does not count a wrong one. Answers whether the level sent differs from
   * the stored one; the transaction reads both again.
   */
  private async checkBeforePassword(
    id: string,
    dto: UpdateAccountDto,
    companyId: string,
    rights: IPolicyRights,
    context: IAuditContext,
  ): Promise<boolean> {
    if (dto.postingLocked === false && !dto.unlockRegulationId) {
      throw fieldsRejected([
        fieldError('unlockRegulationId', EApiErrorCode.AccountUnlockRegulationRequired),
      ]);
    }
    const account = await this.versions.findRow(this.prisma, id, companyId, context);
    await this.versions.assertUnchanged(this.prisma, account, dto.expectedUpdatedAt, context);
    if (
      dto.manualControlLevel === undefined ||
      dto.manualControlLevel === account.manualControlLevel
    ) {
      return false;
    }
    assertNotLooser(
      dto.manualControlLevel,
      await this.findParent(this.prisma, account.parentId, companyId, context),
    );
    assertPolicyRight(policyFor(rights, account));
    return true;
  }

  /**
   * Issue #5: the accounts below that a stricter level would raise with it, for the confirm
   * dialog of "Sửa". The save reads them again: what it raises is what its notice names. Refused
   * to whoever may not change the level (3c): the guard does not know the scope of the account.
   */
  previewRaise(
    id: string,
    level: EManualControlLevel,
    user: IAuthUser,
    request: IAccountRequest,
  ): Promise<IAccountRaisePreview> {
    return this.loggingPolicyRefusal(request, () => this.readRaise(id, level, user, request.audit));
  }

  private async readRaise(
    id: string,
    level: EManualControlLevel,
    user: IAuthUser,
    context: IAuditContext,
  ): Promise<IAccountRaisePreview> {
    const companyId = workingCompanyOf(user);
    const account = await this.versions.findRow(this.prisma, id, companyId, context);
    assertPolicyRight(policyFor(await this.readPolicyRights(user, companyId), account));
    const all = await this.prisma.account.findMany({ select: RAISE_SELECT });
    const seen = await this.permissions.findCompaniesWithCell(this.prisma, [user.id], FIN02_VIEW);
    return splitRaisedCodes(findRaisedChildren(all, id, level), seen.get(user.id) ?? new Set());
  }

  /**
   * Luồng sửa 3a, QT-11 c, QT-63 f: lifting the lock rests on a regulation of the account's
   * company, of Hoàn Long for a shared account, which also needs "Sửa" at Hoàn Long.
   */
  private async decideLock(
    tx: Prisma.TransactionClient,
    user: IAuthUser,
    account: TAccountRow,
    dto: UpdateAccountDto,
  ): Promise<
    { kind: 'NONE' | 'LOCK' } | { kind: 'UNLOCK'; regulation: { id: string; companyName: string } }
  > {
    const decision = decidePostingLock(
      account.postingLocked,
      dto.postingLocked,
      dto.unlockRegulationId,
    );
    if (decision.kind === 'REFUSED') {
      throw fieldsRejected([fieldError('unlockRegulationId', decision.code)]);
    }
    if (decision.kind !== 'UNLOCK') {
      return { kind: decision.kind };
    }
    const { id: rootCompanyId } = await this.findRootCompany(tx);
    if (account.companyId === null) {
      const held = await this.permissions.findCompaniesWithCell(tx, [user.id], FIN02_UPDATE);
      if (!held.get(user.id)?.has(rootCompanyId)) {
        throw new ForbiddenException('A shared account is unlocked with "Sửa" at Hoàn Long');
      }
    }
    const regulation = await this.regulations.findRef(
      tx,
      decision.regulationId,
      findRegulationCompanyId(account.companyId, rootCompanyId),
    );
    if (!regulation) {
      throw fieldsRejected([
        fieldError('unlockRegulationId', EApiErrorCode.AccountUnlockRegulationInvalid),
      ]);
    }
    return { kind: 'UNLOCK', regulation };
  }

  /** Hoàn Long, the company without a parent. */
  private findRootCompany(db: Prisma.TransactionClient): Promise<{ id: string; name: string }> {
    return db.company.findFirstOrThrow({
      where: { parentCompanyId: null },
      select: { id: true, name: true },
    });
  }

  /**
   * 4d (QT-09 b): unless "Thêm" was chosen, the parent is held while the books are asked for its
   * entries, of the company the child is of or of all for a shared one. A posting under way is
   * waited for; one that comes later finds the child and is refused.
   */
  private saveBehindParent(
    dto: CreateAccountDto,
    ownerId: string | null,
    save: (
      tx: Prisma.TransactionClient,
      askTheBooks: (parent: TParentRow) => Promise<void>,
    ) => Promise<string>,
  ): Promise<string> {
    if (!dto.parentId || dto.acknowledgeParentEntries) {
      return this.prisma.serializable((tx) => save(tx, () => Promise.resolve()));
    }
    return writeBehindRowLock(this.prisma, (tx, readBooks) =>
      save(tx, async (parent) => {
        // It takes entries with children too (QT-64), so 4d has nothing to warn about.
        if (parent.code === ALWAYS_POSTABLE_ACCOUNT_CODE) {
          return;
        }
        await lockRow(tx, 'accounts', parent.id);
        const hasEntries = await readBooks((books) =>
          this.usage.hasLiveEntry(books, { accountId: parent.id }, ownerId ?? undefined),
        );
        if (hasEntries) {
          throw accountParentHasEntriesError(parent.code, dto.code);
        }
      }),
    );
  }

  /** 4d1 (QT-09 c), before 4d: at the company the child is of, or at any for a shared one. */
  private async assertNoCashSource(
    tx: Prisma.TransactionClient,
    parent: TParentRow,
    ownerId: string | null,
    user: IAuthUser,
  ): Promise<void> {
    const sources = await this.cashUse.findSources(tx, parent.id, ownerId ?? undefined);
    if (sources.length === 0) {
      return;
    }
    const use = findParentCashUse(
      parent.code,
      sources,
      await this.cashUse.findVisibleCompanies(tx, user.id),
    );
    if (use) {
      throw new AppException(HttpStatus.CONFLICT, use.code, 'A cash source uses the parent', {
        mentions: use.mentions,
      });
    }
  }

  /** The new row, checked in the order of the diagram of UC 4.2: 4b, 4b1, 4c, 4f, 4g, 3b. */
  private async composeNewAccount(
    tx: Prisma.TransactionClient,
    dto: CreateAccountDto,
    companyId: string,
    rights: IPolicyRights,
    context: IAuditContext,
  ): Promise<{ data: Prisma.AccountUncheckedCreateInput; parent: TParentRow | null }> {
    const isShared = dto.scope === EAccountScope.Shared;
    await this.assertCodeFree(tx, dto.code, isShared ? null : companyId);
    const parent = await this.findParent(tx, dto.parentId, companyId, context);
    if (!isShared && !parent) {
      throw accountParentRequiredError();
    }
    if (parent && !hasParentCodePrefix(dto.code, parent.code)) {
      throw accountCodePrefixError(parent.code);
    }
    if (isShared && parent?.company) {
      throw accountSharedUnderOwnError(parent.code, parent.company.name);
    }
    if (parent?.status === ECatalogStatus.Inactive) {
      throw accountParentNotActiveError(parent.code);
    }
    const parentLevel = parent?.manualControlLevel ?? EManualControlLevel.Free;
    const manualControlLevel = dto.manualControlLevel ?? parentLevel;
    assertNotLooser(manualControlLevel, parent);
    if (manualControlLevel !== parentLevel) {
      assertPolicyRight(isShared ? rights.shared : rights.own);
    }
    const data = {
      companyId: isShared ? null : companyId,
      code: dto.code,
      name: dto.name,
      nameEn: dto.nameEn ?? null,
      parentId: parent?.id ?? null,
      level: parent ? parent.level + 1 : 1,
      type: dto.type,
      balanceNature: dto.balanceNature,
      ...inheritTracking(parent ?? NO_TRACKING, dto),
      isForeignMonetaryItem: dto.isForeignMonetaryItem ?? parent?.isForeignMonetaryItem === true,
      postingLocked: dto.postingLocked === true,
      manualControlLevel,
      status: ECatalogStatus.Active,
      ...inheritReportAttributes(parent),
    };
    return { data, parent };
  }

  /**
   * 4b: a shared code is unique in the group, an own one in its company and among the shared.
   * 4b1: a new shared code may not be a company's own. The unique indexes back the first rule.
   */
  private async assertCodeFree(
    tx: Prisma.TransactionClient,
    code: string,
    companyId: string | null,
  ): Promise<void> {
    const taken = await tx.account.findMany({
      where: { code },
      select: { companyId: true, company: { select: { name: true } } },
    });
    if (taken.some((row) => row.companyId === null || row.companyId === companyId)) {
      throw accountCodeTakenError(code);
    }
    const owner = taken.find((row) => row.company !== null)?.company;
    if (companyId === null && owner) {
      throw accountCodeOwnedByCompanyError(code, owner.name);
    }
  }

  /**
   * A parent the working company sees, or none. One deleted since the form was opened names who
   * deleted it (MSG-CHUNG-10); a parent of another company is not found.
   */
  private async findParent(
    db: Prisma.TransactionClient,
    parentId: string | null | undefined,
    companyId: string,
    context: IAuditContext,
  ): Promise<TParentRow | null> {
    if (!parentId) {
      return null;
    }
    const parent = await db.account.findFirst({
      where: { id: parentId, ...visibleAt(companyId) },
      select: PARENT_SELECT,
    });
    return parent ?? this.versions.refuseMissing(db, parentId, companyId, context);
  }

  /** QT-08: a dimension turned on here is turned on in every account below, at any company. */
  private async cascadeTracking(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
    tracking: TAccountTracking,
  ): Promise<IAuditEntry[]> {
    const turnedOn = ACCOUNT_TRACKING_FIELDS.filter((field) => tracking[field] && !account[field]);
    if (turnedOn.length === 0) {
      return [];
    }
    const all = await tx.account.findMany({ select: { id: true, parentId: true } });
    const below = collectSubtree(account.id, new Map(all.map((a) => [a.id, a.parentId])));
    below.delete(account.id);
    const children = await tx.account.findMany({
      where: { id: { in: [...below] }, OR: turnedOn.map((field) => ({ [field]: false })) },
      select: ACCOUNT_SELECT,
    });
    const set = Object.fromEntries(turnedOn.map((field) => [field, true]));
    await tx.account.updateMany({ where: { id: { in: children.map((c) => c.id) } }, data: set });
    return children.map((child) => {
      const diff = diffFields(child, set);
      return composeAccountEntry(EAuditAction.Update, child, diff.before, diff.after);
    });
  }

  /**
   * QT-81 c, issue #5: every account below, at any company, looser than the new level is raised to
   * it in the same transaction; one as strict or stricter keeps its own.
   */
  private async raiseChildren(
    tx: Prisma.TransactionClient,
    account: TAccountRow,
    level: EManualControlLevel,
  ): Promise<IRaised> {
    const all = await tx.account.findMany({ select: RAISE_SELECT });
    const raised = findRaisedChildren(all, account.id, level);
    if (raised.length === 0) {
      return { accounts: [], entries: [] };
    }
    await tx.account.updateMany({
      where: { id: { in: raised.map((child) => child.id) } },
      data: { manualControlLevel: level },
    });
    return {
      accounts: raised,
      entries: raised.map((child) => composeRaisedEntry(child, level, account.code)),
    };
  }

  /**
   * 3c: the right at either company the level of an account may ask for. Read before the
   * transaction, which may run again: the level and the scope are read inside it.
   */
  private async readPolicyRights(user: IAuthUser, companyId: string): Promise<IPolicyRights> {
    const [root, working] = await Promise.all([
      this.findRootCompany(this.prisma),
      this.workingCompany.findById(companyId),
    ]);
    const [shared, own] = await Promise.all([
      this.readPolicyRightAt(user, root),
      this.readPolicyRightAt(user, { id: companyId, name: working?.name ?? '' }),
    ]);
    return { shared, own };
  }

  private async readPolicyRightAt(
    user: IAuthUser,
    company: { id: string; name: string },
  ): Promise<IPolicyRight> {
    const [held, roleName] = await Promise.all([
      this.permissions.findHeld(user.id, company.id),
      this.permissions.findGrantingRoleName(user.id, company.id, CHANGE_POLICY),
    ]);
    return {
      mayChange: hasPermission(held, EAuditModule.Fin02, EPermissionAction.ChangePolicy),
      companyName: company.name,
      roleName: roleName ?? '',
    };
  }
}
