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
import {
  IEntryImportCatalogueRead,
  EntryImportCatalogueService,
} from './entry-import-catalogue.service';
import { checkEntryImportRows, IEntryImportDocument } from './entry-import-document.rules';
import { IEntryImportRow } from './entry-import-file.rules';
import { EntryImportFileService, IKeptEntryFile } from './entry-import-file.service';
import { findKnownEntries } from './entry-import-known';
import { hasPayrollRow } from './entry-import-payroll.rules';
import { composeEntryImportReview } from './entry-import-review.rules';
import {
  holdsJournalCell,
  IJournalAccess,
  IJournalRequest,
  JournalAccessService,
  seesPayroll,
} from './journal-access.service';

/** A file with the choices made for it, checked against the catalogues as they are. */
export interface ICheckedEntryFile {
  rows: IEntryImportRow[];
  documents: IEntryImportDocument[];
  catalogues: IEntryImportCatalogueRead;
}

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
    request: IJournalRequest,
    checkId: string,
    choices: IEntryImportChoices,
  ): Promise<TEntryImportCheckAnswer> {
    const { user, audit, path } = request;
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
    const { documents, catalogues } = await this.check(request, access, file, choices);
    const known = await findKnownEntries(
      this.prisma,
      companyId,
      documents.flatMap(({ documentNumber }) => documentNumber ?? []),
      { seesPay: seesPayroll(access) },
    );
    return {
      entryImportId: null,
      review: composeEntryImportReview(file, documents, indexEntryImportChoices(choices), {
        ...catalogues,
        known,
        canEdit: holdsJournalCell(access, EPermissionAction.Update),
      }),
    };
  }

  /**
   * The rows of a file, checked. It may say what people are paid: whoever sent it knows what is in
   * it, and it is kept from anyone else who may not see that (QT-59 d).
   */
  async check(
    { user, audit, path }: IJournalRequest,
    access: IJournalAccess,
    file: IKeptEntryFile,
    choices: IEntryImportChoices,
  ): Promise<ICheckedEntryFile> {
    const rows = await this.files.readRows(file);
    const catalogues = await this.catalogues.read(
      this.prisma,
      workingCompanyOf(user),
      rows,
      choices,
      { lock: false },
    );
    const documents = checkEntryImportRows(rows, catalogues, indexEntryImportChoices(choices));
    if (
      file.uploadedById !== user.id &&
      hasPayrollRow(
        documents.flatMap((document) => document.rows),
        catalogues,
      )
    ) {
      await this.access.assertSeesPayroll(access, audit, path);
    }
    return { rows, documents, catalogues };
  }
}
