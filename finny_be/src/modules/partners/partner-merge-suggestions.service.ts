import {
  EApiErrorCode,
  ECompanyStatus,
  EAuditAction,
  EAuditObjectType,
  EPartnerAliasSource,
  EPartnerCodeChangeStatus,
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerStatus,
  ICodedRef,
  isWalkInPartner,
} from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import { ConfirmPartnerMergeDto } from './dto/confirm-partner-merge.dto';
import { CreatePartnerMergeSuggestionDto } from './dto/create-partner-merge-suggestion.dto';
import { PartnerMergeSuggestionQueryDto } from './dto/partner-merge-suggestion-query.dto';
import { RejectPartnerMergeSuggestionDto } from './dto/reject-partner-merge-suggestion.dto';
import { PartnerAttachmentsService } from './partner-attachments.service';
import {
  PARTNER_COMPANY_SETTING_AUDIT_SELECT,
  PartnerAuditService,
  partnerAuditEntry,
  toSettingAuditValues,
} from './partner-audit.service';
import { PartnerBalancesService } from './partner-balances.service';
import {
  CODE_CHANGE_NOTICE_SELECT,
  PartnerCodeChangeNoticesService,
} from './partner-code-change-notices.service';
import { PartnerControlNoticesService } from './partner-control-notices.service';
import { partnerIsWalkInError, partnerMergedError } from './partner-errors';
import { findSharedSignals } from './partner-match.rules';
import {
  ICreatePartnerMergeSuggestionResultView,
  IPartnerMergeSuggestionSummaryView,
  IPartnerMergeSuggestionView,
  MERGE_SIDE_SELECT,
  MERGE_SUGGESTION_SELECT,
  MERGE_SUGGESTION_SUMMARY_SELECT,
  toMergeSuggestionSummaryView,
  toMergeSuggestionView,
} from './partner-merge-suggestion.view';
import { findIdentityMismatches, findMergeRefusal, planMerge } from './partner-merge.rules';
import { PartnerMisaRemindersService } from './partner-misa-reminders.service';
import { isAlreadySaved } from './partner-repeats';
import { ACCOUNTANT_ROLES } from './partner-roles';
import { LIVE_PARTNER } from './partner-scope';
import { PartnerSearchService } from './partner-search.service';

const { Pending, Merged, Rejected } = EPartnerMergeSuggestionStatus;

/** What the rules of `partner-match.rules.ts` and `partner-merge.rules.ts` read of a partner. */
const MERGE_CANDIDATE_SELECT = {
  id: true,
  code: true,
  name: true,
  status: true,
  kind: true,
  createdAt: true,
  internalCompanyId: true,
  source: true,
  isCustomer: true,
  isSupplier: true,
  shortName: true,
  taxCode: true,
  identityNo: true,
  otherIdentityNos: true,
  address: true,
  email: true,
  phone: true,
  contactName: true,
  receivableCreditDays: true,
  payableCreditDays: true,
  note: true,
  aliases: { select: { name: true } },
  groups: { select: { groupId: true, group: { select: { isActive: true } } } },
  bankAccounts: {
    select: {
      bankId: true,
      foreignBankName: true,
      foreignSwiftCode: true,
      accountNo: true,
      branch: true,
      accountHolder: true,
      isActive: true,
    },
  },
  companySettings: {
    select: {
      companyId: true,
      receivableAccountCode: true,
      payableAccountCode: true,
      creditLimit: true,
      receivableCreditDays: true,
      payableCreditDays: true,
    },
  },
} as const satisfies Prisma.PartnerSelect;

const CODED_REF_SELECT = { id: true, code: true, name: true } as const;

/** The suggestion of a pair that waits, in either order: there is at most one (QT-23 f). */
const pendingOfPair = (
  firstId: string,
  secondId: string,
): Prisma.PartnerMergeSuggestionWhereInput => ({
  status: Pending,
  OR: [
    { firstPartnerId: firstId, secondPartnerId: secondId },
    { firstPartnerId: secondId, secondPartnerId: firstId },
  ],
});

const notFoundError = (): NotFoundException => new NotFoundException('Merge suggestion not found');

const decidedError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerMergeSuggestionDecided,
    'The merge suggestion has already been confirmed or rejected',
  );

/** A blank note is no note. */
const toNote = (value: string | undefined): string | null =>
  value === undefined || value === '' ? null : value;

interface IDecideAccess {
  hasRole: boolean;
  isCompanyActive: boolean;
}

/**
 * UC 4.9: merge suggestions, one pair of partners each. The controller checks the cells of FIN-03;
 * only an accountant or chief accountant of the working company confirms or rejects (QT-19 f).
 */
@Injectable()
export class PartnerMergeSuggestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codeChangeNotices: PartnerCodeChangeNoticesService,
    private readonly controlNotices: PartnerControlNoticesService,
    private readonly misaReminders: PartnerMisaRemindersService,
    private readonly audit: PartnerAuditService,
    private readonly entries: PartnerEntriesService,
    private readonly balances: PartnerBalancesService,
    private readonly search: PartnerSearchService,
    private readonly attachments: PartnerAttachmentsService,
  ) {}

  /**
   * UC 4.1 step 7: those waiting oldest first, as they are to be decided; of another status, or of
   * every one, newest first.
   */
  async findAll(
    query: PartnerMergeSuggestionQueryDto,
  ): Promise<PaginatedResult<IPartnerMergeSuggestionSummaryView>> {
    const { q, status, skip, limit } = query;
    const isOldestFirst = status === Pending;
    const direction = isOldestFirst ? 'asc' : 'desc';
    const list = {
      select: MERGE_SUGGESTION_SUMMARY_SELECT,
      orderBy: [{ createdAt: direction }, { id: direction }],
    } satisfies Prisma.PartnerMergeSuggestionFindManyArgs;
    if (q) {
      const ids = await this.search.findMergeSuggestionIds(q, { status, isOldestFirst });
      const suggestions = await this.prisma.partnerMergeSuggestion.findMany({
        ...list,
        where: { id: { in: ids.slice(skip, skip + limit) } },
      });
      return new PaginatedResult(suggestions.map(toMergeSuggestionSummaryView), ids.length, query);
    }
    // Prisma leaves out a condition whose value is `undefined`.
    const where = { status };
    const [suggestions, total] = await this.prisma.$transaction([
      this.prisma.partnerMergeSuggestion.findMany({ ...list, where, skip, take: limit }),
      this.prisma.partnerMergeSuggestion.count({ where }),
    ]);
    return new PaginatedResult(suggestions.map(toMergeSuggestionSummaryView), total, query);
  }

  async findOne(id: string, viewer: IAuthUser): Promise<IPartnerMergeSuggestionView> {
    const [suggestion, access] = await Promise.all([
      this.prisma.partnerMergeSuggestion.findUnique({
        where: { id },
        select: MERGE_SUGGESTION_SELECT,
      }),
      this.findDecideAccess(viewer),
    ]);
    if (!suggestion) {
      throw notFoundError();
    }
    const { firstPartner, secondPartner } = suggestion;
    const factsOf = await this.balances.findFacts([firstPartner.id, secondPartner.id], viewer);
    const misaCompanies: ICodedRef[] =
      suggestion.misaCompanyIds.length === 0
        ? []
        : await this.prisma.company.findMany({
            where: { id: { in: suggestion.misaCompanyIds } },
            select: CODED_REF_SELECT,
            orderBy: { code: 'asc' },
          });
    return toMergeSuggestionView(suggestion, {
      canDecide:
        suggestion.status === Pending &&
        access !== null &&
        access.hasRole &&
        access.isCompanyActive,
      misaCompanies,
      factsOf,
    });
  }

  /**
   * UC 4.9 1a: answers with the new suggestion, or with the one already waiting for the pair (1d).
   * A pair rejected before is suggested again: that rejection stays as it was (QT-23 e).
   */
  async create(
    { firstPartnerId, secondPartnerId }: CreatePartnerMergeSuggestionDto,
    actor: IAuthUser,
  ): Promise<ICreatePartnerMergeSuggestionResultView> {
    if (firstPartnerId === secondPartnerId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        EApiErrorCode.PartnerMergeSamePartner,
        'A partner cannot be merged with itself',
      );
    }
    const { id, isExisting } = await this.suggest(firstPartnerId, secondPartnerId, actor.id);
    return { suggestion: await this.findOne(id, actor), isExisting };
  }

  /**
   * UC 4.9 steps 3 to 7: the other partner of the pair is merged into `keepPartnerId`. The rules
   * of QT-13 are checked in the transaction that merges; it is serializable, so that of two
   * accountants confirming at once, or of two suggestions sharing a partner, only one merges.
   */
  async confirm(
    id: string,
    dto: ConfirmPartnerMergeDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerMergeSuggestionView> {
    const companyId = await this.assertMayDecide(actor);
    const verificationNote = toNote(dto.verificationNote);
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const suggestion = await tx.partnerMergeSuggestion.findUnique({
        where: { id },
        select: {
          status: true,
          firstPartnerId: true,
          secondPartnerId: true,
          decidedById: true,
          keptPartnerId: true,
          verificationNote: true,
        },
      });
      if (!suggestion) {
        throw notFoundError();
      }
      // Their own merge sent again is made already (mục 6).
      const { keepPartnerId: keptPartnerId } = dto;
      const merge = { status: Merged, decidedById: actor.id, keptPartnerId, verificationNote };
      if (isAlreadySaved(suggestion, merge)) {
        return [];
      }
      if (suggestion.status !== Pending) {
        throw decidedError();
      }
      const { firstPartnerId, secondPartnerId } = suggestion;
      if (dto.keepPartnerId !== firstPartnerId && dto.keepPartnerId !== secondPartnerId) {
        throw new BadRequestException('The partner kept must be one of the pair');
      }
      const keptId = dto.keepPartnerId;
      const mergedId = keptId === firstPartnerId ? secondPartnerId : firstPartnerId;
      // QT-14 e: the partner merged as it was, for "Lịch sử gộp": read before anything is written.
      const snapshot = await tx.partner.findUniqueOrThrow({
        where: { id: mergedId },
        select: MERGE_SIDE_SELECT,
      });
      // QT-13.3 a. The drafts before the partners, in the order a posting locks them; refused below,
      // the merge undoes this too.
      const usingCompanyIds = await this.entries.findCompaniesUsing(tx, [keptId, mergedId]);
      const movedDrafts = await this.entries.moveDrafts(tx, {
        fromId: mergedId,
        toId: keptId,
        actorId: actor.id,
      });
      // One statement writes both partners first: two merges over the same partners then queue
      // instead of deadlocking, and the one that waited is run again.
      await tx.partner.updateMany({
        where: { id: { in: [keptId, mergedId] } },
        data: { updatedById: actor.id },
      });
      const partners = await tx.partner.findMany({
        where: { id: { in: [keptId, mergedId] } },
        select: MERGE_CANDIDATE_SELECT,
      });
      const kept = partners.find((partner) => partner.id === keptId);
      const merged = partners.find((partner) => partner.id === mergedId);
      if (!kept || !merged) {
        throw new NotFoundException('Partner not found');
      }
      const refusal = findMergeRefusal(kept, merged, {
        typedCode: dto.typedCode,
        verificationNote,
      });
      if (refusal) {
        throw refusal;
      }
      const plan = planMerge(kept, merged);
      // QT-18: both partners, the accounts and the aliases of the one kept, as they were.
      const keptBefore = await this.audit.readPartner(tx, keptId);
      const mergedBefore = await this.audit.readPartner(tx, mergedId);
      const keptAccountsBefore = await this.audit.readAccounts(tx, keptId);
      const aliasIdsBefore = await this.aliasIdsOf(tx, keptId);
      const redirected = await tx.partner.findMany({
        where: { mergedIntoId: mergedId },
        select: { id: true },
      });
      await tx.partner.update({ where: { id: keptId }, data: plan.fill });
      await tx.partnerGroupMember.createMany({
        data: plan.groupIds.map((groupId) => ({ partnerId: keptId, groupId })),
      });
      await tx.partnerBankAccount.createMany({
        data: plan.bankAccounts.map((account) => ({ ...account, partnerId: keptId })),
      });
      await tx.partnerAlias.createMany({
        data: plan.aliases.map((alias) => ({
          ...alias,
          partnerId: keptId,
          source: EPartnerAliasSource.Merged,
          createdById: actor.id,
        })),
        skipDuplicates: true,
      });
      // QT-13.3 a, b: the settings of the companies that set none for the partner kept.
      await tx.partnerCompanySetting.createMany({
        data: plan.companySettings.map((setting) => ({ ...setting, partnerId: keptId })),
      });
      // QT-13.3 a: the files too, which the partner merged still shows.
      const copiedFiles = await this.attachments.copyAll(tx, { fromId: mergedId, toId: keptId });
      // QT-13.5: a partner merged earlier into this one now points at the partner kept.
      await tx.partner.updateMany({
        where: { mergedIntoId: mergedId },
        data: { mergedIntoId: keptId },
      });
      await tx.partner.update({
        where: { id: mergedId },
        data: { status: EPartnerStatus.Merged, mergedIntoId: keptId },
      });
      const decidedAt = new Date();
      // QT-13.7 c: every company with entries of either, else the working one.
      const misaCompanyIds = usingCompanyIds.length > 0 ? usingCompanyIds : [companyId];
      // QT-13.6 a: nobody rejects them; the partner kept names the reason, and their submitters
      // are told it.
      const waitingChanges = await tx.partnerCodeChange.findMany({
        where: { partnerId: mergedId, status: EPartnerCodeChangeStatus.Pending },
        select: CODE_CHANGE_NOTICE_SELECT,
      });
      await tx.partnerCodeChange.updateMany({
        where: { partnerId: mergedId, status: EPartnerCodeChangeStatus.Pending },
        data: {
          status: EPartnerCodeChangeStatus.Rejected,
          closedAt: decidedAt,
          mergedIntoId: keptId,
        },
      });
      await tx.partnerMergeSuggestion.update({
        where: { id },
        data: {
          status: Merged,
          decidedById: actor.id,
          decidedAt,
          keptPartnerId: keptId,
          verificationNote,
          movedVoucherCount: movedDrafts.movedIds.length,
          movedEntryIds: movedDrafts.movedIds,
          mergedPartnerSnapshot: snapshot,
          misaCompanyIds,
        },
      });
      // QT-13.6 b: the other suggestions waiting with the partner merged.
      const closedSuggestions = await tx.partnerMergeSuggestion.findMany({
        where: {
          status: Pending,
          OR: [{ firstPartnerId: mergedId }, { secondPartnerId: mergedId }],
        },
        select: { id: true },
      });
      await tx.partnerMergeSuggestion.updateMany({
        where: {
          status: Pending,
          OR: [{ firstPartnerId: mergedId }, { secondPartnerId: mergedId }],
        },
        data: { status: Rejected, decidedAt, mergedElsewhereIntoId: keptId },
      });
      await this.audit.partnerChanged(tx, context, keptId, keptBefore);
      await this.audit.partnerChanged(tx, context, mergedId, mergedBefore);
      await this.audit.accountsChanged(tx, context, keptId, keptAccountsBefore);
      const aliasesAdded = await tx.partnerAlias.findMany({
        where: { partnerId: keptId, id: { notIn: [...aliasIdsBefore] } },
        select: { id: true, name: true },
      });
      const settingsAdded = await tx.partnerCompanySetting.findMany({
        where: {
          partnerId: keptId,
          companyId: { in: plan.companySettings.map(({ companyId }) => companyId) },
        },
        select: { id: true, ...PARTNER_COMPANY_SETTING_AUDIT_SELECT },
      });
      const { Partner, PartnerAlias, PartnerCodeChange, PartnerMergeSuggestion } = EAuditObjectType;
      await this.audit.record(tx, context, [
        ...movedDrafts.auditEntries,
        ...settingsAdded.map(({ id: settingId, ...setting }) =>
          partnerAuditEntry(
            EAuditAction.Create,
            EAuditObjectType.PartnerCompanySetting,
            settingId,
            {
              companyId: setting.companyId,
              after: toSettingAuditValues(setting),
            },
          ),
        ),
        ...aliasesAdded.map((alias) =>
          partnerAuditEntry(EAuditAction.Create, PartnerAlias, alias.id, {
            after: { partnerId: keptId, name: alias.name },
          }),
        ),
        ...copiedFiles,
        ...redirected.map((partner) =>
          partnerAuditEntry(EAuditAction.Update, Partner, partner.id, {
            before: { mergedIntoId: mergedId },
            after: { mergedIntoId: keptId },
          }),
        ),
        ...waitingChanges.map((change) =>
          partnerAuditEntry(EAuditAction.Update, PartnerCodeChange, change.id, {
            companyId: change.approverCompanyId,
            before: { status: EPartnerCodeChangeStatus.Pending },
            after: { status: EPartnerCodeChangeStatus.Rejected, mergedIntoId: keptId },
          }),
        ),
        ...closedSuggestions.map((closed) =>
          partnerAuditEntry(EAuditAction.Update, PartnerMergeSuggestion, closed.id, {
            before: { status: Pending },
            after: { status: Rejected, mergedElsewhereIntoId: keptId },
          }),
        ),
        partnerAuditEntry(EAuditAction.Approve, PartnerMergeSuggestion, id, {
          before: { status: Pending },
          after: {
            status: Merged,
            keptPartnerId: keptId,
            mergedPartnerId: mergedId,
            verificationNote,
          },
        }),
      ]);
      const rejectedIds = await this.codeChangeNotices.recordRejected(
        tx,
        waitingChanges,
        `Đối tác đã gộp vào ${kept.code}`,
      );
      // QT-32 b, d: every CEO learns of the merge, with the accounts moved; a merge of differing
      // identities marked apart (QT-13.7 b).
      const controlIds = await this.controlNotices.recordMerged(tx, {
        suggestionId: id,
        actorId: actor.id,
        mergedAt: decidedAt,
        merged: { code: merged.code, name: merged.name },
        kept: { code: kept.code, name: kept.name },
        movedAccounts: plan.bankAccounts,
        isIdentityMismatch: findIdentityMismatches(kept, merged).length > 0,
      });
      // QT-13.7 c: once, to the chief accountants of the companies it names.
      const misaIds = await this.misaReminders.recordMerge(tx, {
        suggestionId: id,
        companyIds: misaCompanyIds,
        mergedCode: merged.code,
        keptCode: kept.code,
      });
      return [...rejectedIds, ...controlIds, ...misaIds];
    });
    // Every notice is sent alike, once the merge is saved.
    this.controlNotices.dispatch(noticeIds);
    return this.findOne(id, actor);
  }

  /** UC 4.9 3a: the pair is then remembered (QT-23 d). One statement, so a confirm cannot slip in. */
  async reject(
    id: string,
    { reason }: RejectPartnerMergeSuggestionDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IPartnerMergeSuggestionView> {
    await this.assertMayDecide(actor);
    const count = await this.prisma.$transaction(async (tx) => {
      const rejected = await tx.partnerMergeSuggestion.updateMany({
        where: { id, status: Pending },
        data: {
          status: Rejected,
          decidedById: actor.id,
          decidedAt: new Date(),
          rejectReason: reason,
        },
      });
      if (rejected.count > 0) {
        await this.audit.record(
          tx,
          context,
          partnerAuditEntry(EAuditAction.Update, EAuditObjectType.PartnerMergeSuggestion, id, {
            before: { status: Pending },
            after: { status: Rejected, rejectReason: reason },
          }),
        );
      }
      return rejected.count;
    });
    if (count === 0) {
      const decided = await this.prisma.partnerMergeSuggestion.findUnique({
        where: { id },
        select: { status: true, decidedById: true, rejectReason: true },
      });
      if (!decided) {
        throw notFoundError();
      }
      // Their own rejection sent again is made already (mục 6).
      const rejection = { status: Rejected, decidedById: actor.id, rejectReason: reason };
      if (!isAlreadySaved(decided, rejection)) {
        throw decidedError();
      }
    }
    return this.findOne(id, actor);
  }

  /**
   * The suggestion of the pair that waits, or a new one. Serializable, so that a merge taking one
   * of the pair meanwhile cannot leave a waiting suggestion with a merged partner. The index on
   * the pair keeps two people suggesting it at once from making two: the one refused takes the
   * other's.
   */
  private async suggest(
    firstId: string,
    secondId: string,
    actorId: string,
  ): Promise<{ id: string; isExisting: boolean }> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const partners = await tx.partner.findMany({
          where: { id: { in: [firstId, secondId] }, ...LIVE_PARTNER },
          select: MERGE_CANDIDATE_SELECT,
        });
        const first = partners.find((partner) => partner.id === firstId);
        const second = partners.find((partner) => partner.id === secondId);
        if (!first || !second) {
          throw new NotFoundException('Partner not found');
        }
        if (isWalkInPartner(first) || isWalkInPartner(second)) {
          throw partnerIsWalkInError();
        }
        if (first.status === EPartnerStatus.Merged || second.status === EPartnerStatus.Merged) {
          throw partnerMergedError();
        }
        const waiting = await tx.partnerMergeSuggestion.findFirst({
          where: pendingOfPair(firstId, secondId),
          select: { id: true },
        });
        if (waiting) {
          return { id: waiting.id, isExisting: true };
        }
        const created = await tx.partnerMergeSuggestion.create({
          data: {
            firstPartnerId: firstId,
            secondPartnerId: secondId,
            signals: findSharedSignals(first, second),
            origin: EPartnerMergeSuggestionOrigin.UserSuggested,
            createdById: actorId,
          },
          select: { id: true },
        });
        return { id: created.id, isExisting: false };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      const waiting = await this.prisma.partnerMergeSuggestion.findFirst({
        where: pendingOfPair(firstId, secondId),
        select: { id: true },
      });
      if (!waiting) {
        throw error;
      }
      return { id: waiting.id, isExisting: true };
    }
  }

  /** `null` when the user works in no company. */
  private async findDecideAccess(user: IAuthUser): Promise<IDecideAccess | null> {
    const companyId = user.activeCompanyId;
    if (companyId === null) {
      return null;
    }
    const [company, roles] = await Promise.all([
      this.prisma.company.findUnique({ where: { id: companyId }, select: { status: true } }),
      this.prisma.userCompanyRole.count({
        where: { userId: user.id, companyId, role: { in: ACCOUNTANT_ROLES } },
      }),
    ]);
    return (
      company && { hasRole: roles > 0, isCompanyActive: company.status === ECompanyStatus.Active }
    );
  }

  /**
   * QT-19 f, in the order of the access guard: the role, then the company. Answers with the
   * working company.
   */
  private async aliasIdsOf(tx: Prisma.TransactionClient, partnerId: string): Promise<Set<string>> {
    const aliases = await tx.partnerAlias.findMany({ where: { partnerId }, select: { id: true } });
    return new Set(aliases.map(({ id }) => id));
  }

  private async assertMayDecide(actor: IAuthUser): Promise<string> {
    const access = await this.findDecideAccess(actor);
    if (actor.activeCompanyId === null || access === null || !access.hasRole) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        EApiErrorCode.PermissionDenied,
        'Only an accountant or a chief accountant of the working company decides a merge',
      );
    }
    if (!access.isCompanyActive) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        EApiErrorCode.CompanyInactive,
        'This company is inactive: it can only be looked at',
      );
    }
    return actor.activeCompanyId;
  }
}
