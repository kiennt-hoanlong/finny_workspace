import { ILoginAttemptReviewQuery, IReviewLoginAttempt } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { RoleCompanyAccessService } from '../roles/role-company-access.service';
import { SessionReviewService } from './session-review.service';

/**
 * The "Lượt đăng nhập" tab (FIN-01 UC 4.12, QT-06): read only, newest first, for the same people
 * as the sessions tab. The tries of an email no account has, and those of an account holding no role
 * at any company, are shown only to someone holding the View cell of FIN-01 at the root company.
 */
@Injectable()
export class LoginAttemptReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: RoleCompanyAccessService,
    private readonly sessionReview: SessionReviewService,
  ) {}

  async findPage(
    user: IAuthUser,
    query: Required<Pick<ILoginAttemptReviewQuery, 'page' | 'limit'>> & ILoginAttemptReviewQuery,
  ): Promise<PaginatedResult<IReviewLoginAttempt>> {
    const [userIds, seesOutsiders] = await Promise.all([
      this.sessionReview.findReviewedUserIds(user),
      this.seesOutsiders(user.id),
    ]);
    const where: Prisma.LoginAttemptWhereInput = {
      OR: [
        { userId: { in: userIds } },
        ...(seesOutsiders ? [{ userId: null }, { user: { companyRoles: { none: {} } } }] : []),
      ],
      ...(query.email
        ? { emailInput: { contains: query.email.trim(), mode: 'insensitive' as const } }
        : {}),
      ...(query.method ? { method: query.method } : {}),
      ...(query.result ? { result: query.result } : {}),
      ...(query.from || query.to
        ? {
            attemptedAt: {
              ...(query.from ? { gte: new Date(query.from) } : {}),
              ...(query.to ? { lte: new Date(query.to) } : {}),
            },
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.loginAttempt.findMany({
        where,
        orderBy: [{ attemptedAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        select: {
          id: true,
          attemptedAt: true,
          emailInput: true,
          user: { select: { name: true } },
          method: true,
          result: true,
          failureReason: true,
          ip: true,
        },
      }),
      this.prisma.loginAttempt.count({ where }),
    ]);
    const items = rows.map((row) => ({
      id: row.id,
      attemptedAt: row.attemptedAt.toISOString(),
      emailInput: row.emailInput,
      userName: row.user?.name ?? null,
      method: row.method,
      result: row.result,
      failureReason: row.failureReason,
      ip: row.ip,
    }));
    return new PaginatedResult(items, total, query);
  }

  /** Whether the viewer sees the attempts that belong to no company: no account, or no role. */
  private async seesOutsiders(userId: string): Promise<boolean> {
    const root = await this.prisma.company.findFirst({
      where: { parentCompanyId: null },
      select: { id: true },
    });
    return root !== null && this.access.canView(userId, root.id);
  }
}
