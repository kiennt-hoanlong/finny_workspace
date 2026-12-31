import {
  ELarkLoginHint,
  ELarkOpenOutcome,
  ELoginNotice,
  ILarkApp,
  ILoginNotice,
  ISessionAccess,
  ITokenPair,
  IWorkingCompany,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { UserResponseDto } from '../../users/dto/user-response.dto';
import { ILoginView, TSessionUserView } from '../auth.service';

export class TokenPairResponseDto implements ITokenPair {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ description: 'Single-use: a refresh returns a new pair and voids this one' })
  refreshToken!: string;
}

export class WorkingCompanyResponseDto implements IWorkingCompany {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Shown by the company switcher; empty: the name is shown',
  })
  shortName!: string | null;

  @ApiProperty()
  isActive!: boolean;
}

export class SessionUserResponseDto extends UserResponseDto implements TSessionUserView {
  @ApiProperty({ type: WorkingCompanyResponseDto, nullable: true })
  activeCompany!: WorkingCompanyResponseDto | null;

  @ApiProperty()
  mustChangePassword!: boolean;

  @ApiProperty({ type: [String], example: ['FIN-01.view'] })
  permissions!: string[];

  @ApiProperty({
    type: [String],
    example: ['FIN-02.view'],
    description:
      'The cells held at the root company, whatever company the session works in (FIN-02 QT-63 f); ' +
      'without the cells an administrator may not use, like `permissions` (FIN-01 QT-31.5); empty ' +
      'without a working company',
  })
  rootPermissions!: string[];

  @ApiProperty({
    description:
      'Holds the Quản trị role at any company: FIN-03 refuses them every write, so `permissions` ' +
      'lists none of FIN-03, and its pages say why (FIN-03 §1, UC 4.2 1a)',
  })
  isAdministrator!: boolean;

  @ApiProperty({
    description:
      'Holds the Tổng giám đốc role at any company and is active: the pages show the way to the ' +
      'list of administrators without the View cell of FIN-01 (FIN-01 QT-10a f)',
  })
  isActiveDirector!: boolean;

  @ApiProperty({
    description:
      'Resigned at every company while the account is still open (FIN-01 QT-43.4 e): no company, no ' +
      'permission, and every request but the profile and logging out answers RESIGNED_PROFILE_ONLY',
  })
  hasResigned!: boolean;
}

export class SessionAccessResponseDto
  extends PickType(SessionUserResponseDto, [
    'permissions',
    'rootPermissions',
    'isAdministrator',
    'isActiveDirector',
  ])
  implements ISessionAccess
{
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  activeCompanyId!: string | null;
}

class LoginNoticeResponseDto implements ILoginNotice {
  @ApiProperty({ enum: ELoginNotice })
  code!: ELoginNotice;

  @ApiProperty({ type: String, nullable: true })
  defaultCompanyName!: string | null;
}

export class LoginResultResponseDto extends TokenPairResponseDto implements ILoginView {
  @ApiProperty({ type: SessionUserResponseDto })
  user!: SessionUserResponseDto;

  @ApiProperty({ type: LoginNoticeResponseDto, nullable: true })
  notice!: LoginNoticeResponseDto | null;
}

export class LarkAppResponseDto implements ILarkApp {
  @ApiProperty({ type: String, nullable: true, description: 'Empty: Lark is not connected' })
  appId!: string | null;
}

/**
 * How opening Finny inside Lark ended (FIN-04 UC-04). `login` comes with `SIGNED_IN`; `hint`,
 * `ticket` and `hasEndedSession` with `PASSWORD_NEEDED`.
 */
export class LarkOpenResponseDto {
  @ApiProperty({ enum: ELarkOpenOutcome })
  outcome!: ELarkOpenOutcome;

  @ApiPropertyOptional({ type: LoginResultResponseDto })
  login?: LoginResultResponseDto;

  @ApiPropertyOptional({ enum: ELarkLoginHint })
  hint?: ELarkLoginHint;

  @ApiPropertyOptional({ type: String, nullable: true })
  ticket?: string | null;

  @ApiPropertyOptional()
  hasEndedSession?: boolean;
}
