import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { IAuthUser, IJwtPayload } from '../../../common/interfaces/auth-user.interface';
import { TEnv } from '../../../config/env.schema';
import { SessionsService } from '../../sessions/sessions.service';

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
   */
  async validate(payload: Partial<IJwtPayload>): Promise<IAuthUser> {
    const user = typeof payload.sid === 'string' ? await this.sessions.findUser(payload.sid) : null;
    if (!user) {
      throw new UnauthorizedException();
    }
    return user;
  }
}
