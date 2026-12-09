import { Module } from '@nestjs/common';
import { SessionsModule } from '../sessions/sessions.module';
import { TemporaryPasswordService } from './temporary-password.service';
import { UserCredentialsService } from './user-credentials.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [SessionsModule],
  controllers: [UsersController],
  providers: [UsersService, UserCredentialsService, TemporaryPasswordService],
  exports: [UsersService, UserCredentialsService, TemporaryPasswordService],
})
export class UsersModule {}
