import {
  EJournalEntryOrigin,
  EPermissionAction,
  IJournalEntryInput,
  IJournalEntryPreview,
  INextDocumentNumber,
  INextDocumentNumberQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService } from './journal-access.service';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { JournalEntryCheckService } from './journal-entry-check.service';
import { JournalNumberingService } from './journal-numbering.service';

/** Whoever may fill the form: to make an entry, to change a draft, or to amend a posted one. */
export const ENTRY_FORM_CELLS = [
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.AmendPosted,
] as const;

/** And whoever may reverse one, whose dialog asks for the number of the reversal (route 3.4). */
const NUMBER_CELLS = [...ENTRY_FORM_CELLS, EPermissionAction.Post] as const;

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
    input: IJournalEntryInput,
  ): Promise<IJournalEntryPreview> {
    const companyId = await this.assertAnyCell(request, ENTRY_FORM_CELLS);
    const prepared = await this.check.prepare(this.prisma, companyId, input, {
      entryId: null,
      origin: EJournalEntryOrigin.Manual,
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
