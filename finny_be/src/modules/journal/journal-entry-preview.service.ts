import {
  EJournalEntryOrigin,
  EPermissionAction,
  IJournalEntryPreview,
  INextDocumentNumber,
  INextDocumentNumberQuery,
  IPreviewJournalEntryInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService } from './journal-access.service';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { IPrepareOptions, JournalEntryCheckService } from './journal-entry-check.service';
import { SAVED_ENTRY_SELECT, toSavedBookRates, toSavedReferences } from './journal-entry-saved';
import { journalEntryErrors } from './journal-entry.errors';
import { JournalNumberingService } from './journal-numbering.service';

/** Whoever may fill the form: to make an entry, to change a draft, or to amend a posted one. */
export const ENTRY_FORM_CELLS = [
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.AmendPosted,
] as const;

/** And whoever may reverse one, whose dialog asks for the number of the reversal (route 3.4). */
const NUMBER_CELLS = [...ENTRY_FORM_CELLS, EPermissionAction.Post] as const;

/** What the check is told of the entry besides what the form sends. */
type TKnownEntry = Pick<IPrepareOptions, 'entryId' | 'origin' | 'saved' | 'savedBookRates'>;

const NEW_ENTRY: TKnownEntry = { entryId: null, origin: EJournalEntryOrigin.Manual };

/** Who asks, and the route, for the log of a refusal. */
export interface IPreviewRequest {
  user: IAuthUser;
  audit: IAuditContext;
  path: string;
}

/**
 * Routes 1.4 and 1.6: what the form shows while it is filled. Nothing is saved and nothing is
 * locked: the save checks again under its locks.
 */
@Injectable()
export class JournalEntryPreviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly check: JournalEntryCheckService,
    private readonly cashFlow: JournalCashFlowService,
    private readonly numbering: JournalNumberingService,
  ) {}

  /** UC 4.2 step 9 without the save: errors and warnings, the lines as they would be saved. */
  async validate(
    request: IPreviewRequest,
    { entryId, ...input }: IPreviewJournalEntryInput,
  ): Promise<IJournalEntryPreview> {
    const companyId = await this.assertAnyCell(request, ENTRY_FORM_CELLS);
    const prepared = await this.check.prepare(this.prisma, companyId, input, {
      ...(entryId ? await this.readDraft(companyId, entryId) : NEW_ENTRY),
      lockPeriodIds: null,
      attachedFileCount: input.attachments.length,
    });
    const cashFlowLines = await this.cashFlow.preview(
      this.prisma,
      companyId,
      this.check.toCashFlowSource(prepared),
      {
        currencyCode: prepared.header.currencyCode,
        templateId: prepared.header.templateId,
        isReversal: false,
      },
      input.cashFlowOverrides,
    );
    return {
      issues: prepared.issues,
      lines: prepared.lines.map((line) => ({
        lineNo: line.lineNo,
        debit: line.debit,
        credit: line.credit,
        contraAccountText: line.contraAccountText,
        suggestedBookRate: line.suggestedBookRate,
        // Always so since the dong are typed; a form opened before that still reads it.
        roundingAdjusted: false,
      })),
      cashFlowLines,
      missingAttachmentReasons: prepared.missingAttachmentReasons,
    };
  }

  /**
   * The draft as its save tells the check of it: one made from a file may have an account closed to
   * entries by hand, and a number the books have already (UC 4.17 bước 6).
   */
  private async readDraft(companyId: string, entryId: string): Promise<TKnownEntry> {
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id: entryId, companyId },
      select: SAVED_ENTRY_SELECT,
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    return {
      entryId,
      origin: entry.origin,
      saved: toSavedReferences(entry),
      savedBookRates: toSavedBookRates(entry),
    };
  }

  /** QT-10: the number the next posting of this type and date would get, without taking it. */
  async nextDocumentNumber(
    request: IPreviewRequest,
    query: INextDocumentNumberQuery,
  ): Promise<INextDocumentNumber> {
    const companyId = await this.assertAnyCell(request, NUMBER_CELLS);
    return this.numbering.expectDocumentNumber(this.prisma, companyId, query);
  }

  private async assertAnyCell(
    request: IPreviewRequest,
    cells: typeof ENTRY_FORM_CELLS | typeof NUMBER_CELLS,
  ): Promise<string> {
    const companyId = workingCompanyOf(request.user);
    const access = await this.access.read(request.user.id, companyId);
    await this.access.assertAnyCell(access, cells, request.audit, request.path);
    return companyId;
  }
}
