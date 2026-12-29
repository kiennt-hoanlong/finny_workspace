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

/** A record as the log names it: one shared by the group, unless `companyId` says whose it is. */
export interface ISharedRecord {
  objectType: EAuditObjectType;
  /** Left out when `match` alone tells the record. */
  objectId?: string;
  companyId?: string;
  /** What a save of it is logged as; "Sửa" and "Thêm" when left out. */
  actions?: readonly EAuditAction[];
  /** Tells its lines from those of the other records logged under `objectId`. */
  match?: Prisma.AuditLogWhereInput;
}

const SAVE_ACTIONS: readonly EAuditAction[] = [EAuditAction.Update, EAuditAction.Create];

/** The values a line of the log kept, by field name. */
type TLoggedValues = Readonly<Record<string, Prisma.JsonValue | undefined>>;

/** Who deleted a record a page still shows. */
export interface IRecordRemoval {
  /** The caller did: the same deletion sent again. */
  isOwn: boolean;
  /** What the record held. */
  values: TLoggedValues;
  /** Who, their role, when (MSG-CHUNG-10). */
  mentions: string[];
}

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
    const line = await this.findLastChange(tx, record, record.actions ?? SAVE_ACTIONS);
    if (line?.actorId && line.actorId === context.actorId) {
      return { isOwn: true, mentions: [line.occurredAt.toISOString()] };
    }
    return {
      isOwn: false,
      mentions: await this.describeActor(tx, line, updatedAt, context),
    };
  }

  /** Who deleted the record and what it held; `null` when the log saw no deletion. */
  async describeRemoval(
    tx: TClient,
    record: ISharedRecord,
    context: IAuditContext,
  ): Promise<IRecordRemoval | null> {
    const line = await this.findLastChange(tx, record, [EAuditAction.Delete]);
    return (
      line && {
        isOwn: line.actorId !== null && line.actorId === context.actorId,
        values: toValues(line.before),
        mentions: await this.describeActor(tx, line, line.occurredAt, context),
      }
    );
  }

  private findLastChange(
    tx: TClient,
    record: ISharedRecord,
    actions: readonly EAuditAction[],
  ): Promise<ILastChange | null> {
    return this.auditLog.findLastChange(tx, {
      ...record,
      companyId: record.companyId ?? null,
      actions,
    });
  }

  private describeActor(
    tx: TClient,
    line: ILastChange | null,
    fallback: Date,
    { companyId }: IAuditContext,
  ): Promise<string[]> {
    return describeChangeActor(line, fallback, (actorId) =>
      companyId ? this.permissions.findRolesAt(tx, actorId, companyId) : Promise.resolve([]),
    );
  }
}
