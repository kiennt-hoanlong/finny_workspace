import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { SessionsModule } from '../sessions/sessions.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginAttemptsService } from './login-attempts.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { WorkingCompanyService } from './working-company.service';

@Module({
  imports: [UsersModule, SessionsModule, AuditLogModule, PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, LoginAttemptsService, WorkingCompanyService, JwtStrategy],
})
export class AuthModule {}
