import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  IReportLineAccount,
  IReportLineAccountInput,
  IUpdateReportLineAccountInput,
} from '@finny/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { PrismaService } from '../../database/prisma.service';
import { ISharedRecord, StaleRecordService } from '../access-control/stale-record.service';
import { AccountChainsService } from '../accounts/account-chains.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  findDeleteConflict,
  findLineConflict,
  findMissingFields,
  findSaveConflict,
  IAccountFacts,
  ILineFacts,
  IReportLineConflict,
} from './report-line-account.rules';
import {
  composeReportLineAccountEntry,
  reportLineRefusal,
  toReportLineWriteError,
} from './report-line.errors';
import {
  composeReportLineAccountValues,
  REPORT_LINE_ACCOUNT_SELECT,
  toReportLineAccountView,
  TReportLineAccountRow,
} from './report-line.view';

type TClient = Prisma.TransactionClient;

const refuse = (conflict: IReportLineConflict | null): void => {
  if (conflict) {
    throw reportLineRefusal(conflict);
  }
};

const recordOf = (objectId: string): ISharedRecord => ({
  objectType: EAuditObjectType.ReportLineAccount,
  objectId,
});

type TFilledInput = {
  [K in keyof IReportLineAccountInput]: NonNullable<IReportLineAccountInput[K]>;
};

type TSavableInput = Omit<TFilledInput, 'contraAccountId'> &
  Pick<IReportLineAccountInput, 'contraAccountId'>;

/** 5c: the row with its required fields, or the refusal naming the empty ones. */
const requireFields = (input: IReportLineAccountInput): TSavableInput => {
  const { accountId, method, sign, term, contraAccountId } = input;
  if (accountId !== null && method !== null && sign !== null && term !== null) {
    return { accountId, method, sign, term, contraAccountId };
  }
  throw reportLineRefusal(
    findMissingFields(input) ?? {
      code: EApiErrorCode.ReportLineAccountFieldRequired,
      mentions: [],
    },
  );
};

/** The line a row is on, and the row being edited. */
interface ITarget {
  line: ILineFacts & { id: string };
  current: TReportLineAccountRow | null;
}

/**
 * "Thêm dòng", "Sửa" and "Xóa" of the accounts of a report line (UC 4.5 bước 4 đến 6). Each is one
 * serializable transaction. Whoever saves a row first keeps it: a later save or delete made from an
 * older reading changes nothing. The unique index settles two equal rows added at once (E16).
 */
@Injectable()
export class ReportLineAccountWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly staleRecords: StaleRecordService,
    private readonly accounts: AccountChainsService,
  ) {}

  /** Bước 5. */
  create(
    reportLineId: string,
    input: IReportLineAccountInput,
    context: IAuditContext,
  ): Promise<IReportLineAccount> {
    return this.saving(async (tx) => {
      const line = await tx.reportLine.findUnique({
        where: { id: reportLineId },
        select: { id: true, template: true, isTotal: true },
      });
      if (!line) {
        throw new NotFoundException('Report line not found');
      }
      refuse(findLineConflict(line));
      const data = requireFields(input);
      await this.assertSavable(tx, data, { line, current: null });
      const created = await tx.reportLineAccount.create({
        data: { ...data, reportLineId, isSeeded: false },
        select: REPORT_LINE_ACCOUNT_SELECT,
      });
      await this.record(tx, context, EAuditAction.Create, null, created);
      return toReportLineAccountView(created);
    });
  }

  /** Bước 6: a preloaded row of B01, B02 too, which stays preloaded (QT-24 c). */
  update(
    reportLineId: string,
    id: string,
    { expectedUpdatedAt, ...input }: IUpdateReportLineAccountInput,
    context: IAuditContext,
  ): Promise<IReportLineAccount> {
    return this.saving(async (tx) => {
      const row = await this.findRow(tx, reportLineId, id, context);
      // QT-93 h before 5c: the preloaded row of a line of B03 names no account of its own.
      refuse(findLineConflict(row.reportLine));
      const data = requireFields(input);
      if (row.updatedAt.getTime() !== Date.parse(expectedUpdatedAt)) {
        throw await this.composeStaleRefusal(tx, row, context);
      }
      const line = { ...row.reportLine, id: reportLineId };
      await this.assertSavable(tx, data, { line, current: row });
      const { count } = await tx.reportLineAccount.updateMany({
        where: { id, updatedAt: new Date(expectedUpdatedAt) },
        data,
      });
      if (count === 0) {
        throw await this.composeStaleRefusal(tx, row, context);
      }
      const saved = await tx.reportLineAccount.findUniqueOrThrow({
        where: { id },
        select: REPORT_LINE_ACCOUNT_SELECT,
      });
      await this.record(tx, context, EAuditAction.Update, row, saved);
      return toReportLineAccountView(saved);
    });
  }

  /** Bước 6, 6a. */
  async remove(
    reportLineId: string,
    id: string,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      const row = await this.findRow(tx, reportLineId, id, context);
      refuse(findLineConflict(row.reportLine) ?? findDeleteConflict(row));
      const { count } = await tx.reportLineAccount.deleteMany({
        where: { id, isSeeded: false, updatedAt: new Date(expectedUpdatedAt) },
      });
      if (count === 0) {
        throw await this.composeStaleRefusal(tx, row, context);
      }
      await this.record(tx, context, EAuditAction.Delete, row, null);
    });
  }

  private async saving<T>(work: (tx: TClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.serializable(work);
    } catch (error) {
      throw toReportLineWriteError(error);
    }
  }

  private async record(
    tx: TClient,
    context: IAuditContext,
    action: EAuditAction,
    before: TReportLineAccountRow | null,
    after: TReportLineAccountRow | null,
  ): Promise<void> {
    await this.auditLog.record(
      tx,
      context,
      composeReportLineAccountEntry(
        action,
        (after ?? before)?.id ?? '',
        before && composeReportLineAccountValues(before),
        after && composeReportLineAccountValues(after),
      ),
    );
  }

  /** 5a, first in the diagram (the unique index still decides between two saves at once), to 5d. */
  private async assertSavable(
    tx: TClient,
    input: TSavableInput,
    { line, current }: ITarget,
  ): Promise<void> {
    const { accountId, method, contraAccountId, term } = input;
    const same = await tx.reportLineAccount.count({
      where: {
        reportLineId: line.id,
        accountId,
        method,
        contraAccountId,
        term,
        ...(current ? { id: { not: current.id } } : {}),
      },
    });
    const facts = await this.accounts.findChainFacts(tx, [
      accountId,
      ...(contraAccountId === null ? [] : [contraAccountId]),
    ]);
    const factsOf = (accountIdSent: string, keptId: string | null | undefined): IAccountFacts => {
      const account = facts.get(accountIdSent);
      if (!account) {
        throw new BadRequestException('Unknown account');
      }
      return { ...account, isKept: accountIdSent === keptId };
    };
    refuse(
      findSaveConflict({
        template: line.template,
        account: factsOf(accountId, current?.accountId),
        method,
        contraAccount:
          contraAccountId === null ? null : factsOf(contraAccountId, current?.contraAccountId),
        term,
        isTaken: same > 0,
      }),
    );
  }

  /** The row to write; one deleted since names who deleted it (MSG-CHUNG-10). */
  private async findRow(
    tx: TClient,
    reportLineId: string,
    id: string,
    context: IAuditContext,
  ): Promise<TReportLineAccountRow> {
    const row = await tx.reportLineAccount.findFirst({
      where: { id, reportLineId },
      select: REPORT_LINE_ACCOUNT_SELECT,
    });
    if (row) return row;
    const removal = await this.staleRecords.describeRemoval(tx, recordOf(id), context);
    if (!removal) {
      throw new NotFoundException('Report line account not found');
    }
    const { accountCode, reportLineCode } = removal.values;
    throw reportLineRefusal({
      code: EApiErrorCode.ReportLineAccountRemoved,
      mentions: [
        typeof accountCode === 'string' ? accountCode : '',
        typeof reportLineCode === 'string' ? reportLineCode : '',
        ...removal.mentions,
      ],
    });
  }

  private async composeStaleRefusal(
    tx: TClient,
    row: TReportLineAccountRow,
    context: IAuditContext,
  ) {
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      recordOf(row.id),
      row.updatedAt,
      context,
    );
    return reportLineRefusal({
      code: isOwn
        ? EApiErrorCode.ReportLineAccountChangedByYou
        : EApiErrorCode.ReportLineAccountChanged,
      mentions: [row.account?.code ?? '', row.reportLine.code, ...mentions],
    });
  }
}
