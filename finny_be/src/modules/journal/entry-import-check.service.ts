import {
  EPermissionAction,
  IEntryImportCheckRef,
  IEntryImportChoices,
  TEntryImportCheckAnswer,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { EntryImportCatalogueService } from './entry-import-catalogue.service';
import { checkEntryImportRows } from './entry-import-document.rules';
import { EntryImportFileService } from './entry-import-file.service';
import { findKnownEntries } from './entry-import-known';
import { hasPayrollRow } from './entry-import-payroll.rules';
import { composeEntryImportReview } from './entry-import-review.rules';
import { IJournalRequest, JournalAccessService, seesPayroll } from './journal-access.service';

/**
 * "Màn hình kiểm" (UC 4.17 bước 2, 3). Nothing is saved but the file: each answer checks it anew
 * against the catalogues and the books as they are, so it holds no longer than that. What the
 * drafts are made of is checked once more when they are.
 */
@Injectable()
export class EntryImportCheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly files: EntryImportFileService,
    private readonly catalogues: EntryImportCatalogueService,
  ) {}

  open({ user }: IJournalRequest, file: IUploadedFile | undefined): Promise<IEntryImportCheckRef> {
    return this.files.keep({ uploadedById: user.id, companyId: workingCompanyOf(user) }, file);
  }

  /** The page of a check, for whoever may import or post: a colleague may be sent its address. */
  async review(
    { user, audit, path }: IJournalRequest,
    checkId: string,
    choices: IEntryImportChoices,
  ): Promise<TEntryImportCheckAnswer> {
    const companyId = workingCompanyOf(user);
    const access = await this.access.read(user.id, companyId);
    await this.access.assertAnyCell(
      access,
      [EPermissionAction.Create, EPermissionAction.Post],
      audit,
      path,
    );
    const file = await this.files.findKept(companyId, checkId);
    if (file.entryImportId !== null) {
      return { entryImportId: file.entryImportId, review: null };
    }
    const rows = await this.files.readRows(file);
    const catalogues = await this.catalogues.read(this.prisma, companyId, rows, choices, {
      lock: false,
    });
    const index = indexEntryImportChoices(choices);
    const documents = checkEntryImportRows(rows, catalogues, index);
    // Whoever sent the file knows what is in it.
    if (
      file.uploadedById !== user.id &&
      hasPayrollRow(
        documents.flatMap((document) => document.rows),
        catalogues,
      )
    ) {
      await this.access.assertSeesPayroll(access, audit, path);
    }
    const known = await findKnownEntries(
      this.prisma,
      companyId,
      documents.flatMap(({ documentNumber }) => documentNumber ?? []),
      { seesPay: seesPayroll(access) },
    );
    return {
      entryImportId: null,
      review: composeEntryImportReview(file, documents, index, { ...catalogues, known }),
    };
  }
}
