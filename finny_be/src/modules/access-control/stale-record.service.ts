import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import { PermissionsService } from './permissions.service';

type TClient = Prisma.TransactionClient;

/** Who saved over the reading a form was opened on. */
export interface IRecordChange {
  /** The caller did, in another tab (MSG-CHUNG-03); someone else otherwise (MSG-CHUNG-02). */
  isOwn: boolean;
  /** When, after who and their role unless `isOwn`. */
  mentions: string[];
}

/** Who deleted a record, and what it held. */
export interface IRecordRemoval {
  isOwn: boolean;
  values: TLoggedValues;
  /** The company its line names; `null` for a record shared by the group. */
  companyId: string | null;
  /** Who, their role, when. */
  mentions: string[];
}

/** A record as the log names it: one shared by the group, unless `companyId` says whose it is. */
export interface ISharedRecord {
  objectType: EAuditObjectType;
  /** Left out when `match` alone tells the record. */
  objectId?: string;
  companyId?: string;
  /** Reads its lines whichever company they name: its scope can change. */
  isAnyCompany?: boolean;
  /** What a save of it is logged as; "Sửa" and "Thêm" when left out. */
  actions?: readonly EAuditAction[];
  /** Tells its lines from those of the other records logged under `objectId`. */
  match?: Prisma.AuditLogWhereInput;
  /**
   * For a part of that record, which `match` tells: what a refusal calls it. The log keeps taking it
   * off as a change of the record.
   */
  part?: string;
  /** The lines of other records that save it too, as a name taken off a partner does. */
  alsoSavedBy?: readonly ISharedRecord[];
}

const SAVE_ACTIONS: readonly EAuditAction[] = [EAuditAction.Update, EAuditAction.Create];

/** The values a line of the log kept, by field name. */
export type TLoggedValues = Readonly<Record<string, Prisma.JsonValue | undefined>>;

const toValues = (before: Prisma.JsonValue | null): TLoggedValues =>
  before !== null && typeof before === 'object' && !Array.isArray(before) ? before : {};

/**
 * What happened to a record since a form read it, from the audit log (FIN-02 2.3 dòng
 * 6): the words of the refusal belong to the catalogue that asks.
 */
@Injectable()
export class StaleRecordService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
  ) {}

  /** Who saved the record last: another (name, role, when) or the caller (when). */
  async describeChange(
    tx: TClient,
    record: ISharedRecord,
    updatedAt: Date,
    context: IAuditContext,
  ): Promise<IRecordChange> {
    const line = await this.findLastSave(tx, record);
    if (line?.actorId && line.actorId === context.actorId) {
      return { isOwn: true, mentions: [line.occurredAt.toISOString()] };
    }
    return {
      isOwn: false,
      mentions: await this.describeActor(tx, line, updatedAt),
    };
  }

  /** Who deleted the record (name, role, when) and what it held; `null` when the log saw none. */
  async describeRemoval(
    tx: TClient,
    record: ISharedRecord,
    context: IAuditContext,
  ): Promise<IRecordRemoval | null> {
    const line = await this.findLastChange(tx, record, [
      record.part === undefined ? EAuditAction.Delete : EAuditAction.Update,
    ]);
    return (
      line && {
        isOwn: line.actorId !== null && line.actorId === context.actorId,
        values: toValues(line.before),
        companyId: line.companyId,
        mentions: await this.describeActor(tx, line, line.occurredAt),
      }
    );
  }

  private async findLastSave(tx: TClient, record: ISharedRecord): Promise<ILastChange | null> {
    const lines = await Promise.all(
      [record, ...(record.alsoSavedBy ?? [])].map((one) =>
        this.findLastChange(tx, one, one.actions ?? SAVE_ACTIONS),
      ),
    );
    return lines.reduce((last, line) => (line && (!last || line.seq > last.seq) ? line : last));
  }

  private findLastChange(
    tx: TClient,
    record: ISharedRecord,
    actions: readonly EAuditAction[],
  ): Promise<ILastChange | null> {
    const { objectType, objectId, companyId, isAnyCompany, match } = record;
    return this.auditLog.findLastChange(tx, {
      objectType,
      objectId,
      companyId: isAnyCompany ? undefined : (companyId ?? null),
      actions,
      ...(match && { match }),
    });
  }

  private describeActor(tx: TClient, line: ILastChange | null, fallback: Date): Promise<string[]> {
    return describeChangeActor(line, fallback, (change) =>
      this.permissions.findRoleOfChange(tx, change),
    );
  }
}
