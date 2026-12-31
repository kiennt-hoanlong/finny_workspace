import {
  composePermissionCode,
  EAuditModule,
  EAuditObjectType,
  EPermissionAction,
  IRecordHistoryEntry,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { composePageViewer, RecordHistoryService } from '../audit-log/record-history.service';
import { UserScopeService } from './user-scope.service';

const VIEW_USERS = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);

/**
 * "Lịch sử thay đổi" on the user page (FIN-01 UC 4.5 step 7, sequence diagram 22). The route has
 * asked for the View cell of FIN-01 at the working company; the account must also be one whose
 * page the caller opens, and its roles show only for the companies where the caller holds that
 * cell. Both are read on every request (QT-33 d).
 */
@Injectable()
export class UserHistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly permissions: PermissionsService,
    private readonly history: RecordHistoryService,
  ) {}

  async findPage(
    user: IAuthUser,
    id: string,
    query: RecordHistoryQueryDto,
    { audit, path }: { audit: IAuditContext; path: string },
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    await this.scope.assertMayView(user, id, audit, path);
    const viewed = await this.permissions.findCompaniesWithCell(this.prisma, [user.id], VIEW_USERS);
    return this.history.findPage(
      {
        objectType: EAuditObjectType.User,
        id,
        viewedCompanyIds: [...(viewed.get(user.id) ?? [])],
      },
      query,
      composePageViewer(user, EAuditModule.Fin01),
    );
  }
}
