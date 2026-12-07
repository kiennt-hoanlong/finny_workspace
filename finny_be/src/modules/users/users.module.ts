import { Module } from '@nestjs/common';
import { SessionsModule } from '../sessions/sessions.module';
import { UserCredentialsService } from './user-credentials.service';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [SessionsModule],
  controllers: [UsersController],
  providers: [UsersService, UserCredentialsService],
  exports: [UsersService, UserCredentialsService],
})
export class UsersModule {}
