import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { LarkModule } from '../../lark/lark.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { LarkAccountsModule } from '../lark-accounts/lark-accounts.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AccessGuard } from './guards/access.guard';
import { ResignedGuard } from './guards/resigned.guard';
import { LarkOpenTicketsService } from './lark-open-tickets.service';
import { LarkOpenService } from './lark-open.service';
import { LoginAlertService } from './login-alert.service';
import { LoginAttemptsService } from './login-attempts.service';
import { LoginFailureWindowService } from './login-failure-window.service';
import { PasswordChangeService } from './password-change.service';
import { PasswordConfirmationService } from './password-confirmation.service';
import { ScreenAccessController } from './screen-access.controller';
import { ScreenAccessService } from './screen-access.service';
import { SessionCheckController } from './session-check.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { TemporaryLockService } from './temporary-lock.service';
import { WorkingCompanyService } from './working-company.service';

@Module({
  imports: [
    UsersModule,
    SessionsModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
    LarkModule,
    LarkAccountsModule,
    PassportModule,
    JwtModule.register({}),
  ],
  controllers: [AuthController, SessionCheckController, ScreenAccessController],
  providers: [
    AuthService,
    LarkOpenTicketsService,
    LarkOpenService,
    LoginAttemptsService,
    LoginFailureWindowService,
    LoginAlertService,
    WorkingCompanyService,
    TemporaryLockService,
    PasswordConfirmationService,
    PasswordChangeService,
    ScreenAccessService,
    JwtStrategy,
    // Registered here, after the guards of CommonModule: it needs the user the JWT guard sets.
    { provide: APP_GUARD, useClass: ResignedGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
  exports: [
    WorkingCompanyService,
    LoginAttemptsService,
    LoginFailureWindowService,
    PasswordConfirmationService,
  ],
})
export class AuthModule {}
