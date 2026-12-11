import { EApiErrorCode, EAuditAction, EAuditModule, EAuditObjectType } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { SessionEndReason } from '@prisma/client';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { UserCredentialsService } from '../users/user-credentials.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { PasswordConfirmationService } from './password-confirmation.service';
import { WorkingCompanyService } from './working-company.service';

const wrongCurrentPassword = (): AppException =>
  new AppException(
    HttpStatus.FORBIDDEN,
    EApiErrorCode.CurrentPasswordWrong,
    'The current password is wrong',
  );

/** FIN-01 UC 4.2, sequence diagram 3: a signed-in user replaces their own password. */
@Injectable()
export class PasswordChangeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordConfirmationService,
    private readonly credentials: UserCredentialsService,
    private readonly sessions: SessionsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
  ) {}

  async change(user: IAuthUser, dto: ChangePasswordDto, audit: IAuditContext): Promise<void> {
    const checked = await this.passwords.check(
      user,
      dto.currentPassword,
      audit,
      wrongCurrentPassword,
    );
    if (dto.newPassword === dto.currentPassword) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        EApiErrorCode.NewPasswordSameAsCurrent,
        'The new password is the current one',
      );
    }
    // Hashed before the transaction: it is slow.
    const passwordHash = await argon2.hash(dto.newPassword);

    // The password, the sign-out everywhere, the audit line and the notice: all or nothing.
    const noticeId = await this.prisma.$transaction(async (tx) => {
      // Another change, or an administrator, replaced the password while this one was checked.
      if (!(await this.credentials.replacePassword(tx, checked, passwordHash))) {
        throw wrongCurrentPassword();
      }
      await this.sessions.endAllOf(
        user.id,
        { reason: SessionEndReason.PASSWORD_CHANGED, endedById: user.id },
        tx,
      );
      await this.auditLog.record(tx, audit, {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.User,
        module: EAuditModule.Fin01,
        objectId: user.id,
        companyId: null,
        relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, user.id),
        before: { mustChangePassword: checked.mustChangePassword },
        after: { mustChangePassword: false, passwordChanged: true },
      });
      return this.notifications.record(tx, {
        kind: ENotificationKind.PasswordChanged,
        recipientUserId: user.id,
        payload: { at: new Date().toISOString() },
      });
    });
    this.notifications.dispatch(noticeId);
  }
}
