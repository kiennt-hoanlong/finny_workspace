import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './config/env.schema';
import { DatabaseModule } from './database/database.module';
import { MailModule } from './mail/mail.module';
import { AdminCommandModule } from './modules/admin-command/admin-command.module';
import { RedisModule } from './redis/redis.module';

/**
 * What the process of the administration command runs: the command and what it stands on, not
 * `AppModule`. The whole application takes up scheduled jobs and waiting imports as it starts, and
 * a command that ends seconds later would cut them off half-way. Nothing that starts background
 * work may be imported here, whatever the environment says (a test checks it).
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    RedisModule,
    MailModule,
    DatabaseModule,
    AdminCommandModule,
  ],
})
export class AdminCommandAppModule {}
