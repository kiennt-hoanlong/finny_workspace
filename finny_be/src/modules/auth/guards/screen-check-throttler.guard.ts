import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';

/** Pages opened by their address that one person may ask about in a minute. */
export const SCREEN_CHECK_LIMIT = 30;

/**
 * `POST /access/screen-checks` writes a line to the audit log whenever it refuses, so one person may
 * ask less often than on other routes. Counted per user, not per address: an office shares one. It
 * is set on the route, which puts it after the JWT guard that says who asks; the general limit per
 * address still applies before that.
 */
@Injectable()
export class ScreenCheckThrottlerGuard extends ThrottlerGuard {
  override async onModuleInit(): Promise<void> {
    await super.onModuleInit();
    this.throttlers = [{ name: 'default', limit: SCREEN_CHECK_LIMIT, ttl: 60_000 }];
  }

  protected override getTracker({ user }: { user: IAuthUser }): Promise<string> {
    return Promise.resolve(`user:${user.id}`);
  }
}
