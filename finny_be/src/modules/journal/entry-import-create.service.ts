import { EPermissionAction, ICreateEntryImportInput, IMadeEntryImport } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { EntryImportCheckService } from './entry-import-check.service';
import { EntryImportFileService } from './entry-import-file.service';
import { EntryImportPlanService } from './entry-import-plan.service';
import { EntryImportWriterService } from './entry-import-writer.service';
import { entryImportErrors } from './entry-import.errors';
import { MADE_ENTRY_IMPORT_SELECT, toMadeEntryImport } from './entry-import.view';
import { IJournalRequest, JournalAccessService } from './journal-access.service';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { LEDGER_BATCH_TIMEOUT_MS } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

/**
 * "Lập bút toán Nháp" (UC 4.17 bước 3): a checked file becomes an import with its drafts, whole or
 * not at all. A file makes one import: asked for again, whoever made it is answered the same, and
 * anyone else that it was done (3b, 3c).
 */
@Injectable()
export class EntryImportCreateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly files: EntryImportFileService,
    private readonly checks: EntryImportCheckService,
    private readonly plans: EntryImportPlanService,
    private readonly writer: EntryImportWriterService,
    private readonly drafts: JournalDraftSaveService,
  ) {}

  async create(
    request: IJournalRequest,
    { checkId, choices, duplicatesKey }: ICreateEntryImportInput,
  ): Promise<IMadeEntryImport> {
    const { user, audit, path } = request;
    const actor: IDraftActor = {
      companyId: workingCompanyOf(user),
      actorId: user.id,
      at: new Date(),
    };
    const access = await this.access.read(user.id, actor.companyId);
    if (choices.merges.length > 0) {
      await this.access.assertAnyCell(access, [EPermissionAction.Update], audit, path);
    }
    const file = await this.files.findKept(actor.companyId, checkId);
    if (file.entryImportId !== null) {
      return this.answerMade(this.prisma, file.id, actor);
    }
    const { rows } = await this.checks.check(request, access, file, choices);
    return this.drafts.inTransaction(
      audit,
      async (tx) => {
        if (!(await this.takeFile(tx, file.id, actor))) {
          return { result: await this.answerMade(tx, file.id, actor), auditEntries: [] };
        }
        const plan = await this.plans.lock(tx, actor.companyId, rows, choices);
        if (plan.isStale || (duplicatesKey ?? plan.duplicatesKey) !== plan.duplicatesKey) {
          throw entryImportErrors.stale();
        }
        const { made, auditEntries } = await this.writer.write(tx, actor, file.id, plan);
        return { result: made, auditEntries };
      },
      { timeoutMs: LEDGER_BATCH_TIMEOUT_MS },
    );
  }

  /** Of two people who press the button at once, the second waits here for the first one. */
  private async takeFile(tx: TTx, storedFileId: string, { at }: IDraftActor): Promise<boolean> {
    const { count } = await tx.storedFile.updateMany({
      where: { id: storedFileId, attachedAt: null },
      data: { attachedAt: at },
    });
    return count === 1;
  }

  private async answerMade(
    db: TTx,
    storedFileId: string,
    { actorId }: IDraftActor,
  ): Promise<IMadeEntryImport> {
    const made = await db.entryImport.findUnique({
      where: { storedFileId },
      select: { ...MADE_ENTRY_IMPORT_SELECT, createdById: true },
    });
    if (made === null) {
      // The import was deleted since, and the file went with it.
      throw entryImportErrors.checkNotFound();
    }
    if (made.createdById !== actorId) {
      throw entryImportErrors.stale();
    }
    return toMadeEntryImport(made);
  }
}
