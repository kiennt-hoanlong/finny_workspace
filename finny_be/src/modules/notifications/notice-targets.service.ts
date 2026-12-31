import { EAuditModule, EPermissionAction } from '@finny/shared';
import { Injectable } from '@nestjs/common';

/** Where the record of a notice is, and who may open it. */
export interface INoticeTargetPlace {
  /** The page of the web application that shows the record. */
  path: string;
  /** The company the record belongs to; `null` for a record of no company. */
  companyId: string | null;
  /**
   * The cell that lets someone see the record. `null`: a page everyone signed in may open, such
   * as "Hồ sơ của tôi", which is opened without looking at any right.
   */
  permission: { module: EAuditModule; action: EPermissionAction } | null;
}

/** How one type of record is opened from a notice. The module that owns the record registers it. */
export interface INoticeTarget {
  /** The `type` its notices carry in `event.record`. */
  type: string;
  /** `null`: the record is no longer there. */
  locate(recordId: string): Promise<INoticeTargetPlace | null>;
  /**
   * Whether this viewer sees the record without the cell at its company ("Người nhận thay, hay
   * người khác, không giữ vai trò nào ở pháp nhân của thông báo nhưng được xem đúng bản ghi đó").
   */
  isOpenTo?(viewerId: string, recordId: string): Promise<boolean>;
}

/** The record of a notice that tells someone about their own account. */
export const MY_PROFILE_RECORD = 'MY_PROFILE';

const MY_PROFILE_TARGET: INoticeTarget = {
  type: MY_PROFILE_RECORD,
  locate: () => Promise.resolve({ path: '/profile', companyId: null, permission: null }),
};

/**
 * FIN-04 "Mở bản ghi từ thông báo": a notice names its record by a type and an id, and the
 * address in the Lark message only names the notice. What page that is, and who may open it, is
 * asked here when the button is pressed, of the module that owns the record.
 */
@Injectable()
export class NoticeTargetsService {
  private readonly byType = new Map<string, INoticeTarget>([
    [MY_PROFILE_TARGET.type, MY_PROFILE_TARGET],
  ]);

  /** Called by the module that owns the record, as it starts. */
  register(target: INoticeTarget): void {
    this.byType.set(target.type, target);
  }

  find(type: string): INoticeTarget | null {
    return this.byType.get(type) ?? null;
  }
}
