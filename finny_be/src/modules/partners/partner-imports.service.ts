import {
  EAuditAction,
  EAuditObjectType,
  EPartnerImportColumn,
  EPartnerImportRowAction,
  EPartnerImportRowReason,
  EPartnerStatus,
  IPartnerImportRow,
  IResolvedPartnerImportRow,
  normalizePartnerNameKey,
  parseWaitingPartnerImportFlag,
  PARTNER_IMPORT_REVIEW_RESULTS,
  PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH,
} from '@finny/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  PartnerImportRow,
  PartnerImportRowResult,
  PartnerImportSource,
  PartnerImportStatus,
  Prisma,
} from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { requireText } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { CreatePartnerImportDto } from './dto/create-partner-import.dto';
import {
  PartnerImportPendingRowQueryDto,
  PartnerImportQueryDto,
  PartnerImportRowQueryDto,
} from './dto/partner-import-query.dto';
import { ResolvePartnerImportRowDto } from './dto/resolve-partner-import-row.dto';
import { PartnerAccessService } from './partner-access.service';
import { PartnerAuditService, partnerAuditEntry } from './partner-audit.service';
import { isPartnerCodeTaken } from './partner-codes';
import { findCreatedDespiteHint, saveCreatedDespiteHint } from './partner-duplicates';
import { partnerInactiveError, partnerMergedError } from './partner-errors';
import {
  assertRowCodeFree,
  checkRowAgainstDirectory,
  createImportedPartner,
  importedOutcome,
  importRowDecidedError,
  IRowOutcome,
  isRowChoiceMade,
  isRowOutcome,
  rowReason,
  skippedOutcome,
  toRowData,
} from './partner-import.rows';
import { PartnerImportRunner } from './partner-import.runner';
import {
  countImportRows,
  getImportCode,
  IPartnerImportPendingRowView,
  IPartnerImportView,
  loadPartnerImportPendingRowViews,
  loadPartnerImportRowView,
  PARTNER_IMPORT_PENDING_ROW_SELECT,
  PARTNER_IMPORT_ROW_SELECT,
  PARTNER_IMPORT_SELECT,
  SuggestionReader,
  toImportCells,
  toPartnerImportView,
} from './partner-import.view';
import { carriesName } from './partner-match.rules';
import { isAccountant } from './partner-roles';
import { LIVE_PARTNER } from './partner-scope';

const { PENDING, ERROR, IMPORTED } = PartnerImportRowResult;
const AUTO_CODE_ATTEMPTS = 5;
const ROW_ORDER = {
  rowNumber: 'asc',
} as const satisfies Prisma.PartnerImportRowOrderByWithRelationInput;

const importNotFoundError = (): NotFoundException => new NotFoundException('Import not found');

interface IWaitingRow {
  id: string;
  importId: string;
  rowNumber: number;
  cells: Prisma.JsonValue;
  suggestions: Prisma.JsonValue;
  import: { source: PartnerImportSource };
}

/** The name a row came with. */
const getRowName = ({ cells }: Pick<IWaitingRow, 'cells'>): string =>
  toImportCells(cells)[EPartnerImportColumn.Name]?.trim() ?? '';

/** The code a row of a file came with, as it is stored: '' without one, and for a row of a sync. */
const getFileCode = ({ cells, import: { source } }: Pick<IWaitingRow, 'cells' | 'import'>) =>
  source === PartnerImportSource.EXCEL ? getImportCode(toImportCells(cells)) : '';

interface IDecision {
  decidedById: string;
  decidedAt: Date;
}

/**
 * What a choice did beside the row, told in the message after it: what "Dùng đối tác này" kept of
 * the row for the partner (QT-22 b), or the suggestions "Không phải, thêm đối tác mới" left (f).
 */
type TDoneByChoice = Omit<IResolvedPartnerImportRow, keyof IPartnerImportRow>;

const NOTHING_MORE: TDoneByChoice = {
  savedAlias: null,
  savedOldCode: null,
  createdMergeSuggestions: [],
};

/**
 * UC 4.6: imports of partners from Excel; the controllers check who may (QT-19 c). The rows are
 * checked by `PartnerImportRunner`.
 */
@Injectable()
export class PartnerImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runner: PartnerImportRunner,
    private readonly audit: PartnerAuditService,
    private readonly access: PartnerAccessService,
  ) {}

  /** UC 4.6 step 2: the import and its rows are saved, waiting; the rows are checked after. */
  async create(
    { fileName, rows }: CreatePartnerImportDto,
    actorId: string,
    context: IAuditContext,
  ): Promise<IPartnerImportView> {
    const rowNumbers = new Set(rows.map(({ rowNumber }) => rowNumber));
    if (rowNumbers.size !== rows.length) {
      throw new BadRequestException('Each row number is sent once');
    }
    const created = await this.prisma.$transaction(
      async (tx) => {
        const record = await tx.partnerImport.create({
          data: {
            source: PartnerImportSource.EXCEL,
            fileName,
            totalRows: rows.length,
            lastRowNumber: Math.max(...rowNumbers),
            createdById: actorId,
          },
          select: PARTNER_IMPORT_SELECT,
        });
        await tx.partnerImportRow.createMany({
          data: rows.map(({ rowNumber, cells }) => ({
            importId: record.id,
            rowNumber,
            cells: toImportCells({ ...cells }),
          })),
        });
        // QT-18 "tải lên lượt nhập": the partners it adds have lines of their own.
        await this.audit.record(
          tx,
          context,
          partnerAuditEntry(EAuditAction.Create, EAuditObjectType.PartnerImport, record.id, {
            after: { fileName, totalRows: rows.length },
          }),
        );
        return record;
      },
      // Under the 15 s the web server waits for this route (BACKEND_TIMEOUT_MS): a save that
      // takes longer is undone here, not kept after the browser has been told it failed.
      { timeout: 10_000 },
    );
    this.runner.wake();
    return toPartnerImportView(created);
  }

  async findAll({
    page,
    limit,
    skip,
    source,
    hasPending,
  }: PartnerImportQueryDto): Promise<PaginatedResult<IPartnerImportView>> {
    const waiting = { some: { result: PENDING } };
    const where: Prisma.PartnerImportWhereInput = {
      source,
      ...(hasPending === undefined
        ? {}
        : { rows: hasPending ? waiting : { none: { result: PENDING } } }),
    };
    const [records, total] = await Promise.all([
      this.prisma.partnerImport.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
        select: PARTNER_IMPORT_SELECT,
      }),
      this.prisma.partnerImport.count({ where }),
    ]);
    const counts = await countImportRows(
      this.prisma,
      records.map(({ id }) => id),
    );
    return new PaginatedResult(
      records.map((record) => toPartnerImportView(record, counts.get(record.id))),
      total,
      { page, limit },
    );
  }

  async findOne(id: string): Promise<IPartnerImportView> {
    const record = await this.prisma.partnerImport.findUnique({
      where: { id },
      select: PARTNER_IMPORT_SELECT,
    });
    if (!record) {
      throw importNotFoundError();
    }
    const counts = await countImportRows(this.prisma, [id]);
    return toPartnerImportView(record, counts.get(id));
  }

  /** The rows the import did not write: in error, skipped and waiting (design 4.6). */
  async findRows(
    id: string,
    { page, limit, skip, result }: PartnerImportRowQueryDto,
    viewerId: string,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    const masksCells = await this.masksCellsOf(id, viewerId);
    return this.findRowPage(
      { importId: id, result: result ?? { in: [...PARTNER_IMPORT_REVIEW_RESULTS] } },
      { page, limit, skip },
      masksCells,
    );
  }

  /** "Dòng được tự cấp mã": the rows whose partner was given a code. */
  async findAssignedCodes(
    id: string,
    { page, limit, skip }: PartnerImportRowQueryDto,
    viewerId: string,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    const masksCells = await this.masksCellsOf(id, viewerId);
    return this.findRowPage(
      { importId: id, isCodeAssigned: true },
      { page, limit, skip },
      masksCells,
    );
  }

  /** "Dòng chưa thêm được tài khoản ngân hàng": the rows imported without theirs (QT-28 d). */
  async findAccountNotes(
    id: string,
    { page, limit, skip }: PartnerImportRowQueryDto,
    viewerId: string,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    const masksCells = await this.masksCellsOf(id, viewerId);
    return this.findRowPage(
      { importId: id, accountFault: { not: null } },
      { page, limit, skip },
      masksCells,
    );
  }

  /**
   * The error file: the rows in error, and the rows a failed import never reached (3a). It is sent
   * again once corrected, so whoever `seesImportedNumbers` gets a person's numbers as typed; anyone
   * else gets them masked.
   */
  async findErrorRows(id: string, viewer: IAuthUser): Promise<IPartnerImportRow[]> {
    const record = await this.prisma.partnerImport.findUnique({
      where: { id },
      select: { status: true, createdById: true },
    });
    if (!record) {
      throw importNotFoundError();
    }
    const notReached = record.status === PartnerImportStatus.FAILED ? [{ result: null }] : [];
    const rows = await this.prisma.partnerImportRow.findMany({
      where: { importId: id, OR: [{ result: ERROR }, ...notReached] },
      orderBy: ROW_ORDER,
      select: PARTNER_IMPORT_ROW_SELECT,
    });
    const masksCells = !(await this.access.seesImportedNumbers(viewer, record.createdById));
    const toView = await loadPartnerImportRowView(this.prisma, rows, masksCells);
    return rows.map((row) => toView(row));
  }

  /** "Dòng chờ chọn": the rows of every import that wait, newest import first. */
  async findPendingRows({
    page,
    limit,
    skip,
    importId,
    source,
  }: PartnerImportPendingRowQueryDto): Promise<PaginatedResult<IPartnerImportPendingRowView>> {
    const where: Prisma.PartnerImportRowWhereInput = {
      result: PENDING,
      importId,
      ...(source === undefined ? {} : { import: { source } }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.partnerImportRow.findMany({
        where,
        orderBy: [{ import: { createdAt: 'desc' } }, { importId: 'asc' }, ROW_ORDER],
        skip,
        take: limit,
        select: PARTNER_IMPORT_PENDING_ROW_SELECT,
      }),
      this.prisma.partnerImportRow.count({ where }),
    ]);
    return new PaginatedResult(await loadPartnerImportPendingRowViews(this.prisma, rows), total, {
      page,
      limit,
    });
  }

  /**
   * UC 4.6 step 6: one of the three buttons of a row waiting. Answers with the row decided. "Bỏ qua
   * dòng này" without its reason, or with one too long, is refused at the field (6a, 6b).
   */
  async resolve(
    id: string,
    input: ResolvePartnerImportRowDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<IResolvedPartnerImportRow> {
    if (input.action === EPartnerImportRowAction.Skip) {
      requireText('reason', input.reason, PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH);
    }
    const done = await this.decide(id, input, actor, context);
    return { ...(await this.findRow(id, actor.id)), ...done };
  }

  /**
   * SERIALIZABLE, and the row is written only while it waits, so two people choosing at once decide
   * it once: the second gets 409, unless it is the first one's own choice sent again (mục 6). Tried
   * again when the code of the row's partner was taken at the same moment, by a partner saved or by
   * another row it is kept for: a code given is given anew, a code of the file is then found taken.
   */
  private async decide(
    id: string,
    input: ResolvePartnerImportRowDto,
    actor: IAuthUser,
    context: IAuditContext,
  ): Promise<TDoneByChoice> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.prisma.serializable(async (tx) => {
          const row = await tx.partnerImportRow.findUnique({
            where: { id },
            select: {
              id: true,
              importId: true,
              rowNumber: true,
              result: true,
              cells: true,
              suggestions: true,
              reasonCode: true,
              reasonValue: true,
              partnerId: true,
              decidedById: true,
              decidedAt: true,
              import: { select: { source: true } },
            },
          });
          if (!row) {
            throw new NotFoundException('Import row not found');
          }
          if (row.result !== PENDING) {
            if (!isRowChoiceMade(row, input, actor.id)) {
              throw importRowDecidedError();
            }
            return this.findDone(tx, row);
          }
          const decision = { decidedById: actor.id, decidedAt: new Date() };
          return this.decideRow(tx, row, input, actor, decision, context);
        });
      } catch (error) {
        const isCodeTaken = uniqueViolationFields(error).includes('code');
        if (!isCodeTaken || attempt === AUTO_CODE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  private async decideRow(
    tx: Prisma.TransactionClient,
    row: IWaitingRow,
    input: ResolvePartnerImportRowDto,
    actor: IAuthUser,
    decision: IDecision,
    context: IAuditContext,
  ): Promise<TDoneByChoice> {
    switch (input.action) {
      case EPartnerImportRowAction.UseExisting:
        return this.useExisting(tx, row, input, decision, context);
      case EPartnerImportRowAction.CreateNew:
        return this.createNew(tx, row, actor, decision, context);
      case EPartnerImportRowAction.Skip:
        await this.skip(tx, row, input.reason ?? null, decision, context);
        return NOTHING_MORE;
    }
  }

  /**
   * UC 4.6 step 6, "Bỏ qua dòng này": the row is skipped for the reason given, and the log keeps it
   * on the import. Nothing is created and no alias kept.
   */
  private async skip(
    tx: Prisma.TransactionClient,
    row: IWaitingRow,
    reason: string | null,
    decision: IDecision,
    context: IAuditContext,
  ): Promise<void> {
    const outcome = skippedOutcome(rowReason(EPartnerImportRowReason.SkippedByUser, reason));
    await this.writeDecision(tx, row.id, outcome, decision);
    await this.audit.record(
      tx,
      context,
      partnerAuditEntry(EAuditAction.Update, EAuditObjectType.PartnerImport, row.importId, {
        before: { rowNumber: row.rowNumber, result: PENDING },
        after: { rowNumber: row.rowNumber, result: outcome.result, reason },
      }),
    );
  }

  /**
   * QT-22 b, g: nothing is created and no account added (QT-28 c). The name of the row becomes an
   * alias of the partner unless it carries that name already, and the code of an Excel row an old
   * code of it, as the books of MISA go on writing that code; both without the right to edit it.
   */
  private async useExisting(
    tx: Prisma.TransactionClient,
    row: IWaitingRow,
    { partnerId, reactivate }: ResolvePartnerImportRowDto,
    decision: IDecision,
    context: IAuditContext,
  ): Promise<TDoneByChoice> {
    if (partnerId === undefined) {
      throw new BadRequestException('The partner is not one the row suggests');
    }
    // A partner merged or deleted since the page was read is answered so, as the page explains:
    // the suggestions already show the partner kept in its place, or no longer show it.
    const partner = await tx.partner.findFirst({
      where: { id: partnerId, ...LIVE_PARTNER },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        aliases: { select: { name: true } },
      },
    });
    if (!partner) {
      throw new NotFoundException('Partner not found');
    }
    if (partner.status === EPartnerStatus.Merged) {
      throw partnerMergedError();
    }
    const suggestions = await SuggestionReader.load(tx, [row]);
    if (!suggestions.shownIds(row.suggestions).includes(partnerId)) {
      throw new BadRequestException('The partner is not one the row suggests');
    }
    if (partner.status === EPartnerStatus.Inactive) {
      if (reactivate !== true) {
        throw partnerInactiveError(partner.code);
      }
      const before = await this.audit.readPartner(tx, partner.id);
      await tx.partner.update({
        where: { id: partner.id },
        data: { status: EPartnerStatus.Active, updatedById: decision.decidedById },
      });
      await this.audit.partnerChanged(tx, context, partner.id, before);
    }
    const name = getRowName(row);
    const isCarried = carriesName(
      [partner.name, ...partner.aliases.map((alias) => alias.name)],
      name,
    );
    const isSaved = !isCarried && (await this.saveAlias(tx, partner.id, name, decision, context));
    const savedOldCode = await this.saveOldCode(tx, partner.id, getFileCode(row), decision);
    const outcome = {
      ...skippedOutcome(rowReason(EPartnerImportRowReason.UsedExisting, partner.code)),
      partnerId: partner.id,
    };
    await this.writeDecision(tx, row.id, outcome, decision);
    if (savedOldCode !== null) {
      // On the import: the history of the partner tells only of an old code taken off (UC 4.3
      // step 3).
      await this.audit.record(
        tx,
        context,
        partnerAuditEntry(EAuditAction.Update, EAuditObjectType.PartnerImport, row.importId, {
          before: { rowNumber: row.rowNumber, result: PENDING },
          after: {
            rowNumber: row.rowNumber,
            result: outcome.result,
            partnerId: partner.id,
            oldCode: savedOldCode,
          },
        }),
      );
    }
    return { ...NOTHING_MORE, savedAlias: isSaved ? name : null, savedOldCode };
  }

  /**
   * Whether the name was added, at the moment of the choice (`findDone` reads it back by that). Of
   * two people adding one name at once, the second is tried again from the start and finds the name
   * carried; the unique index would leave it out here too.
   */
  private async saveAlias(
    tx: Prisma.TransactionClient,
    partnerId: string,
    name: string,
    { decidedById: createdById, decidedAt: createdAt }: IDecision,
    context: IAuditContext,
  ): Promise<boolean> {
    const nameKey = normalizePartnerNameKey(name);
    const { count } = await tx.partnerAlias.createMany({
      data: [{ partnerId, name, nameKey, createdById, createdAt }],
      skipDuplicates: true,
    });
    if (count === 0) {
      return false;
    }
    const alias = await tx.partnerAlias.findFirstOrThrow({
      where: { partnerId, nameKey },
      select: { id: true },
    });
    await this.audit.record(
      tx,
      context,
      partnerAuditEntry(EAuditAction.Create, EAuditObjectType.PartnerAlias, alias.id, {
        after: { partnerId, name },
      }),
    );
    return true;
  }

  /**
   * The code, once it is kept as an old code of the partner; `null` when it is not: the row has
   * none, or a partner has it already, this one or another (QT-22 b, QT-01).
   */
  private async saveOldCode(
    tx: Prisma.TransactionClient,
    partnerId: string,
    code: string,
    { decidedById: createdById, decidedAt: createdAt }: IDecision,
  ): Promise<string | null> {
    if (code === '' || (await isPartnerCodeTaken(tx, code))) {
      return null;
    }
    // A row is there when the code was taken off a partner before (UC 4.3 step 7).
    const kept = { partnerId, createdById, createdAt, removedAt: null };
    await tx.partnerImportedCode.upsert({
      where: { code },
      create: { code, ...kept },
      update: kept,
    });
    return code;
  }

  /**
   * QT-22 d to f: the row's partner is created as the run would have. An accountant's choice
   * remembers each pair with a suggestion at once; anybody else's leaves a merge suggestion
   * waiting for each. The row is checked again first: the directory may have changed meanwhile.
   * A code taken since leaves the row waiting (6c); any other fault ends it, as the run would.
   */
  private async createNew(
    tx: Prisma.TransactionClient,
    row: IWaitingRow,
    actor: IAuthUser,
    decision: IDecision,
    context: IAuditContext,
  ): Promise<TDoneByChoice> {
    const cells = toImportCells(row.cells);
    await assertRowCodeFree(tx, cells);
    const entry = await checkRowAgainstDirectory(tx, cells, parseWaitingPartnerImportFlag);
    if (isRowOutcome(entry)) {
      await this.writeDecision(tx, row.id, entry, decision);
      return NOTHING_MORE;
    }
    const shown = (await SuggestionReader.load(tx, [row])).read(row.suggestions);
    const partner = await createImportedPartner(tx, entry, actor.id);
    await this.audit.partnerCreated(tx, context, partner.id);
    await this.writeDecision(tx, row.id, importedOutcome(partner.id, entry), decision);
    const createdMergeSuggestions = await saveCreatedDespiteHint(
      tx,
      partner.id,
      shown.map(({ partner: suggested, signals }) => ({ partnerId: suggested.id, signals })),
      { id: actor.id, isAccountant: await isAccountant(tx, actor) },
    );
    return { ...NOTHING_MORE, createdMergeSuggestions };
  }

  /** What the choice did, for the answer to the same choice sent again: what it saved is there. */
  private async findDone(
    tx: Prisma.TransactionClient,
    row: Pick<PartnerImportRow, 'result' | 'cells' | 'partnerId' | 'decidedById' | 'decidedAt'> &
      Pick<IWaitingRow, 'import'>,
  ): Promise<TDoneByChoice> {
    const { partnerId, decidedById, decidedAt } = row;
    if (!partnerId || !decidedById || !decidedAt) {
      return NOTHING_MORE;
    }
    if (row.result === IMPORTED) {
      const createdMergeSuggestions = await findCreatedDespiteHint(tx, partnerId, decidedById);
      return { ...NOTHING_MORE, createdMergeSuggestions };
    }
    const name = getRowName(row);
    const code = getFileCode(row);
    const byThisChoice = { partnerId, createdById: decidedById, createdAt: decidedAt };
    const aliasCount = await tx.partnerAlias.count({
      where: { ...byThisChoice, nameKey: normalizePartnerNameKey(name) },
    });
    const codeCount = await tx.partnerImportedCode.count({
      where: { ...byThisChoice, code, removedAt: null },
    });
    return {
      ...NOTHING_MORE,
      savedAlias: aliasCount > 0 ? name : null,
      savedOldCode: codeCount > 0 ? code : null,
    };
  }

  /** The row's choice, written only while the row waits. */
  private async writeDecision(
    tx: Prisma.TransactionClient,
    rowId: string,
    outcome: IRowOutcome,
    decision: IDecision,
  ): Promise<void> {
    const { count } = await tx.partnerImportRow.updateMany({
      where: { id: rowId, result: PENDING },
      data: {
        ...toRowData(outcome),
        // The suggestions stay as the row showed them; a later import no longer compares with it.
        suggestions: undefined,
        matchName: null,
        taxCode: null,
        identityNo: null,
        ...decision,
      },
    });
    if (count === 0) {
      throw importRowDecidedError();
    }
  }

  private async findRow(id: string, viewerId: string): Promise<IPartnerImportRow> {
    const row = await this.prisma.partnerImportRow.findUniqueOrThrow({
      where: { id },
      select: { ...PARTNER_IMPORT_ROW_SELECT, import: { select: { createdById: true } } },
    });
    const masksCells = row.import.createdById !== viewerId;
    const toView = await loadPartnerImportRowView(this.prisma, [row], masksCells);
    return toView(row);
  }

  private async findRowPage(
    where: Prisma.PartnerImportRowWhereInput,
    { page, limit, skip }: Pick<PartnerImportRowQueryDto, 'page' | 'limit' | 'skip'>,
    masksCells: boolean,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    const [rows, total] = await Promise.all([
      this.prisma.partnerImportRow.findMany({
        where,
        orderBy: ROW_ORDER,
        skip,
        take: limit,
        select: PARTNER_IMPORT_ROW_SELECT,
      }),
      this.prisma.partnerImportRow.count({ where }),
    ]);
    const toView = await loadPartnerImportRowView(this.prisma, rows, masksCells);
    return new PaginatedResult(
      rows.map((row) => toView(row)),
      total,
      { page, limit },
    );
  }

  /**
   * Whether `viewerId` reads a person's numbers masked in the lists of the import's rows, as anyone
   * but who uploaded the file does (QT-34 a, b): the file was theirs. The Update cell shows them in
   * the error file alone (`findErrorRows`).
   */
  private async masksCellsOf(id: string, viewerId: string): Promise<boolean> {
    const record = await this.prisma.partnerImport.findUnique({
      where: { id },
      select: { createdById: true },
    });
    if (!record) {
      throw importNotFoundError();
    }
    return record.createdById !== viewerId;
  }
}
