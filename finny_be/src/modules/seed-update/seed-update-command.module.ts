import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from '../../config/env.schema';
import { DatabaseModule } from '../../database/database.module';
import { SeedUpdateModule } from './seed-update.module';

/**
 * All that `node dist/seed-update.js` starts: the settings, the database and the steps. Never
 * `AppModule`: its modules set work going as they start (the imports of partners that wait, the
 * scheduled jobs, the permissions), which is not for a command, let alone one that only looks.
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    DatabaseModule,
    SeedUpdateModule,
  ],
})
export class SeedUpdateCommandModule {}
