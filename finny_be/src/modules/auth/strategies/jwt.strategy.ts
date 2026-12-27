import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { IAuthUser, IJwtPayload } from '../../../common/interfaces/auth-user.interface';
import { TEnv } from '../../../config/env.schema';
import { SessionsService } from '../../sessions/sessions.service';
import { sessionEndedByRoleChange } from '../session-ended';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService<TEnv, true>,
    private readonly sessions: SessionsService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_ACCESS_SECRET', { infer: true }),
    });
  }

  /**
   * A valid signature is not enough: the session behind the token may have ended since it was
   * issued (logout, a new password or role, a deleted user). The caller is read from the session.
   * Passport has checked the signature and the expiry by now, so the one reason that may be told,
   * a change of roles, is told to who holds a token of that session only.
   */
  async validate(payload: Partial<IJwtPayload>): Promise<IAuthUser> {
    if (typeof payload.sid !== 'string') {
      throw new UnauthorizedException();
    }
    const user = await this.sessions.findUser(payload.sid);
    if (user) {
      return user;
    }
    throw (await this.sessions.wasEndedByRoleChange(payload.sid))
      ? sessionEndedByRoleChange()
      : new UnauthorizedException();
  }
}
