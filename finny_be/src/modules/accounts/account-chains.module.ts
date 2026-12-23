import { Module } from '@nestjs/common';
import { AccountChainsService } from './account-chains.service';

/**
 * Apart from `AccountsModule`, which refers to the catalogues that point to an account: they, and
 * the mapping of cash lines, read an account with those above it without referring back.
 */
@Module({
  providers: [AccountChainsService],
  exports: [AccountChainsService],
})
export class AccountChainsModule {}
