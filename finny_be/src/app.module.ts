import { randomUUID } from 'node:crypto';
import { CONFIRM_PASSWORD_HEADER, REQUEST_ID_HEADER } from '@finny/shared';
import { ThrottlerStorageRedisService } from '@nest-lab/throttler-storage-redis';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import Redis from 'ioredis';
import { LoggerModule } from 'nestjs-pino';
import { CommonModule } from './common/common.module';
import { TEnv, validateEnv } from './config/env.schema';
import { DatabaseModule } from './database/database.module';
import { MailModule } from './mail/mail.module';
import { AccessReviewModule } from './modules/access-review/access-review.module';
import { AccountingPoliciesModule } from './modules/accounting-policies/accounting-policies.module';
import { AccountingRegulationsModule } from './modules/accounting-regulations/accounting-regulations.module';
import { AccountsModule } from './modules/accounts/accounts.module';
import { AdminCommandModule } from './modules/admin-command/admin-command.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { AuthModule } from './modules/auth/auth.module';
import { BanksModule } from './modules/banks/banks.module';
import { CashFlowMappingsModule } from './modules/cash-flow-mappings/cash-flow-mappings.module';
import { CashSourcesModule } from './modules/cash-sources/cash-sources.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { ControlSettingsModule } from './modules/control-settings/control-settings.module';
import { CurrenciesModule } from './modules/currencies/currencies.module';
import { DefaultAccountsModule } from './modules/default-accounts/default-accounts.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { EmployeesModule } from './modules/employees/employees.module';
import { ExpenseItemsModule } from './modules/expense-items/expense-items.module';
import { FiscalYearsModule } from './modules/fiscal-years/fiscal-years.module';
import { HealthModule } from './modules/health/health.module';
import { JournalModule } from './modules/journal/journal.module';
import { LarkLinksModule } from './modules/lark-links/lark-links.module';
import { MisaAccountsModule } from './modules/misa-accounts/misa-accounts.module';
import { NoticeWorkerModule } from './modules/notifications/notice-worker.module';
import { NumberingRulesModule } from './modules/numbering-rules/numbering-rules.module';
import { PartnersModule } from './modules/partners/partners.module';
import { PeriodLocksModule } from './modules/period-locks/period-locks.module';
import { ProfileModule } from './modules/profile/profile.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { ReportLinesModule } from './modules/report-lines/report-lines.module';
import { RolesModule } from './modules/roles/roles.module';
import { SampleEntriesModule } from './modules/sample-entries/sample-entries.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';
import { SentNoticesModule } from './modules/sent-notices/sent-notices.module';
import { SetupModule } from './modules/setup/setup.module';
import { UserAdminModule } from './modules/users/user-admin.module';
import { UsersModule } from './modules/users/users.module';
import { VoucherTypesModule } from './modules/voucher-types/voucher-types.module';
import { REDIS_CLIENT } from './redis/redis.constants';
import { RedisModule } from './redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<TEnv, true>) => {
        const isDev = config.get('NODE_ENV', { infer: true }) === 'development';
        return {
          pinoHttp: {
            level: config.get('LOG_LEVEL', { infer: true }),
            genReqId: (req, res) => {
              const header = req.headers[REQUEST_ID_HEADER];
              const id = typeof header === 'string' && header ? header : randomUUID();
              res.setHeader(REQUEST_ID_HEADER, id);
              return id;
            },
            redact: [
              'req.headers.authorization',
              'req.headers.cookie',
              `req.headers["${CONFIRM_PASSWORD_HEADER}"]`,
            ],
            ...(isDev
              ? { transport: { target: 'pino-pretty', options: { singleLine: true } } }
              : {}),
          },
        };
      },
    }),
    RedisModule,
    MailModule,
    ThrottlerModule.forRootAsync({
      inject: [ConfigService, REDIS_CLIENT],
      useFactory: (config: ConfigService<TEnv, true>, redis: Redis) => ({
        throttlers: [
          {
            ttl: config.get('THROTTLE_TTL_MS', { infer: true }),
            limit: config.get('THROTTLE_LIMIT', { infer: true }),
          },
        ],
        storage: new ThrottlerStorageRedisService(redis),
      }),
    }),
    DatabaseModule,
    CommonModule,
    HealthModule,
    UsersModule,
    UserAdminModule,
    AuthModule,
    CompaniesModule,
    DepartmentsModule,
    AccountsModule,
    MisaAccountsModule,
    FiscalYearsModule,
    PeriodLocksModule,
    CurrenciesModule,
    ExpenseItemsModule,
    ProjectsModule,
    SampleEntriesModule,
    DefaultAccountsModule,
    ReportLinesModule,
    CashFlowMappingsModule,
    ApprovalsModule,
    CashSourcesModule,
    AccountingRegulationsModule,
    AccountingPoliciesModule,
    VoucherTypesModule,
    NumberingRulesModule,
    ControlSettingsModule,
    EmployeesModule,
    SchedulerModule,
    NoticeWorkerModule,
    SentNoticesModule,
    LarkLinksModule,
    PartnersModule,
    JournalModule,
    RolesModule,
    AccessReviewModule,
    BanksModule,
    ProfileModule,
    AuditLogModule,
    SetupModule,
    AdminCommandModule,
  ],
})
export class AppModule {}
