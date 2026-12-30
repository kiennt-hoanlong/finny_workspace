import {
  DISCREPANCY_ATTACHMENT_MAX_COUNT,
  DISCREPANCY_NOTE_MAX_LENGTH,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyStatus,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  IResolvedDiscrepancies,
  IResolveDiscrepancyInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma, StoredFilePurpose } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { requireText } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { reconciliationErrors } from './balance-reconciliation.errors';
import { computeDifference, IMarking, isSameMarking } from './balance-reconciliation.rules';
import { TDiscrepancyFigures, toComparedBalance } from './balance-reconciliation.view';
import { JournalDraftWriterService } from './journal-draft-writer.service';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerCheckNoticesService } from './ledger-check-notices.service';
import { systemClock, TClock } from './ledger-check-runs.service';
import { LedgerWriteService } from './ledger-write.service';

const MARKED_LINE_SELECT = {
  id: true,
  storedDebit: true,
  recomputedDebit: true,
  storedCredit: true,
  recomputedCredit: true,
  storedClosing: true,
  recomputedClosing: true,
} satisfies Prisma.BalanceDiscrepancySelect;

type TMarkedLine = { id: string } & TDiscrepancyFigures;

/** The balance a line is about: its lines in every run are one row on the screen. */
const BALANCE_SELECT = {
  periodId: true,
  accountId: true,
  partyKey: true,
} satisfies Prisma.BalanceDiscrepancySelect;

const isAlreadyResolved = (error: unknown): boolean =>
  error instanceof AppException && error.code === EApiErrorCode.DiscrepancyAlreadyResolved;

/** "Đánh dấu đã xử lý" (UC 4.13, QT-58 a, route 7.4). */
@Injectable()
export class BalanceDiscrepancyResolveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerWriteService,
    private readonly drafts: JournalDraftWriterService,
    private readonly notices: LedgerCheckNoticesService,
  ) {}

  /**
   * Closes the lines of the balance named, once: the same person who sends the same marking again
   * is answered as the first time, and nothing is written again (`isSameMarking`).
   */
  async resolve(
    user: IAuthUser,
    id: string,
    input: IResolveDiscrepancyInput,
    audit: IAuditContext,
    clock: TClock = systemClock,
  ): Promise<IResolvedDiscrepancies> {
    const companyId = workingCompanyOf(user);
    const { storedFileIds } = input;
    const note = requireText('note', input.note, DISCREPANCY_NOTE_MAX_LENGTH);
    if (storedFileIds.length > DISCREPANCY_ATTACHMENT_MAX_COUNT) {
      throw reconciliationErrors.attachmentLimit();
    }
    const marking: IMarking = { actorId: user.id, note, storedFileIds };
    try {
      return await this.closeLines(companyId, id, marking, audit, clock);
    } catch (error) {
      // Read once the refusal undid all of it: of two presses at once, the first is committed.
      const repeated = isAlreadyResolved(error)
        ? await this.findRepeated(companyId, id, marking)
        : null;
      if (repeated === null) {
        throw error;
      }
      return repeated;
    }
  }

  /** The marking `marking` repeats, by what it closed; `null` when it repeats none. */
  private async findRepeated(
    companyId: string,
    id: string,
    marking: IMarking,
  ): Promise<IResolvedDiscrepancies | null> {
    const line = await this.prisma.balanceDiscrepancy.findFirst({
      where: { id, companyId },
      select: {
        ...BALANCE_SELECT,
        resolution: true,
        note: true,
        resolvedById: true,
        resolvedAt: true,
        attachments: { select: { storedFileId: true } },
      },
    });
    if (line === null || !isSameMarking(line, marking)) {
      return null;
    }
    const { periodId, accountId, partyKey, resolvedById, resolvedAt } = line;
    // One marking gives every line it closes the same moment.
    const closedCount = await this.prisma.balanceDiscrepancy.count({
      where: { companyId, periodId, accountId, partyKey, resolvedById, resolvedAt },
    });
    return { closedCount };
  }

  /**
   * Closes every open line of the period, account and party of the line named, whichever run found
   * it: they are one row on the screen. The files go with each line closed, since each is read on
   * its own later. Only lines still open are closed, by one statement: a run or another person who
   * was first leaves nothing to close, and the marking is refused whole (pair 9).
   */
  private closeLines(
    companyId: string,
    id: string,
    { actorId, note, storedFileIds }: IMarking,
    audit: IAuditContext,
    clock: TClock,
  ): Promise<IResolvedDiscrepancies> {
    // No amount of the books moves, so no posting waits for this.
    return this.ledger.run(companyId, { audit, holdBooks: false }, async (tx) => {
      const { status } = await tx.company.findUniqueOrThrow({
        where: { id: companyId },
        select: { status: true },
      });
      if (status !== ECompanyStatus.Active) {
        throw journalEntryErrors.companyInactive();
      }
      const line = await tx.balanceDiscrepancy.findFirst({
        where: { id, companyId },
        select: { ...BALANCE_SELECT, run: { select: { startedAt: true } } },
      });
      if (line === null) {
        throw reconciliationErrors.discrepancyNotFound();
      }
      const { periodId, accountId, partyKey } = line;
      const at = clock();
      await this.drafts.takeOwnFiles(
        tx,
        companyId,
        storedFileIds.map((storedFileId) => ({ storedFileId })),
        { actorId, at, purpose: StoredFilePurpose.RECONCILIATION_EVIDENCE },
      );
      const closed: TMarkedLine[] = await tx.balanceDiscrepancy.updateManyAndReturn({
        where: { companyId, periodId, accountId, partyKey, status: EDiscrepancyStatus.Open },
        data: {
          status: EDiscrepancyStatus.Resolved,
          resolution: EDiscrepancyResolution.Manual,
          note,
          resolvedById: actorId,
          resolvedAt: at,
        },
        select: MARKED_LINE_SELECT,
      });
      if (!closed.some((marked) => marked.id === id)) {
        throw reconciliationErrors.discrepancyAlreadyResolved();
      }
      await tx.balanceDiscrepancyAttachment.createMany({
        data: closed.flatMap(({ id: discrepancyId }) =>
          storedFileIds.map((storedFileId) => ({
            discrepancyId,
            storedFileId,
            attachedById: actorId,
            attachedAt: at,
          })),
        ),
      });
      return {
        result: { closedCount: closed.length },
        auditEntries: closed.map((marked) => ({
          action: EAuditAction.ConfirmDifference,
          objectType: EAuditObjectType.BalanceDiscrepancy,
          module: EAuditModule.Fin13,
          objectId: marked.id,
          companyId,
          before: { status: EDiscrepancyStatus.Open },
          after: {
            status: EDiscrepancyStatus.Resolved,
            resolution: EDiscrepancyResolution.Manual,
            note,
            periodId,
            accountId,
            partyKey,
            difference: computeDifference(toComparedBalance(marked)),
            storedFileIds,
          },
        })),
        noticeIds: await this.notices.recordResolved(tx, {
          companyId,
          actorId,
          at,
          startedAt: line.run.startedAt ?? at,
          periodId,
        }),
      };
    });
  }
}
