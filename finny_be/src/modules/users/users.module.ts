import { Module } from '@nestjs/common';
import { TemporaryPasswordService } from './temporary-password.service';
import { UserAffiliationsService } from './user-affiliations.service';
import { UserCredentialsService } from './user-credentials.service';
import { UsersService } from './users.service';

/**
 * The account data other modules build on. The routes of `/users` live in `UserAdminModule`,
 * which needs the auth and notification modules that themselves import this one.
 */
@Module({
  providers: [
    UsersService,
    UserCredentialsService,
    TemporaryPasswordService,
    UserAffiliationsService,
  ],
  exports: [
    UsersService,
    UserCredentialsService,
    TemporaryPasswordService,
    UserAffiliationsService,
  ],
})
export class UsersModule {}
