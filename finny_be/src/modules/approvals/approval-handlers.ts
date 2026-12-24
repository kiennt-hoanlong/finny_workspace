import { EApprovalRequestKind, EApprovalTargetType, EPermissionAction } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';

/** A stored request, as a handler reads it. */
export interface IStoredApproval {
  id: string;
  kind: EApprovalRequestKind;
  companyId: string | null;
  targetType: EApprovalTargetType;
  targetKey: string;
  /** What the change applies, as the module that sent it wrote it. */
  data: Record<string, unknown>;
  requesterId: string;
  decidedById: string | null;
  /** `null` until it is decided; the moment of the decision when `apply` runs. */
  decidedAt: Date | null;
}

/**
 * What a module does with one kind of request (Bảng 4.9): checks it again when the CEO confirms,
 * writes it, or cleans up after a rejection or a withdrawal. Each runs in the transaction of the
 * decision, so a refusal leaves everything as it was.
 */
export interface IApprovalHandler {
  readonly kind: EApprovalRequestKind;
  /** The FIN-02 cell the requester must still hold at the company (QT-37.2 a). */
  readonly requiredAction: EPermissionAction;
  /** QT-37.2: the reason the change cannot be applied now, or `null`. */
  recheck(tx: Prisma.TransactionClient, request: IStoredApproval): Promise<AppException | null>;
  /** Applies the change and logs it on the record; returns the notices it recorded. */
  apply(
    tx: Prisma.TransactionClient,
    request: IStoredApproval,
    context: IAuditContext,
  ): Promise<string[]>;
  /** After a rejection or a withdrawal: a record created for the request leaves (QT-59 j). */
  discard(
    tx: Prisma.TransactionClient,
    request: IStoredApproval,
    context: IAuditContext,
  ): Promise<void>;
  /** Bảng 4.9b dòng 9: the files the record holds, shown with the evidence of the request. */
  findFileIds(tx: Prisma.TransactionClient, request: IStoredApproval): Promise<string[]>;
  /** The id "Mở bản ghi đích" opens, or `null` when the record is gone. */
  findTargetId(tx: Prisma.TransactionClient, request: IStoredApproval): Promise<string | null>;
}

/** The handlers, one per kind, registered by the modules that own the records. */
@Injectable()
export class ApprovalHandlerRegistry {
  private readonly handlers = new Map<EApprovalRequestKind, IApprovalHandler>();

  register(handler: IApprovalHandler): void {
    this.handlers.set(handler.kind, handler);
  }

  get(kind: EApprovalRequestKind): IApprovalHandler {
    const handler = this.handlers.get(kind);
    if (!handler) {
      throw new Error(`No handler for approval requests of kind ${kind}`);
    }
    return handler;
  }
}
