import { ELoginNotice, ILoginNotice, ITokenPair, IWorkingCompany } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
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
    description:
      'Holds the Quản trị role at any company: FIN-03 refuses them every write, so `permissions` ' +
      'lists none of FIN-03, and its pages say why (FIN-03 §1, UC 4.2 1a)',
  })
  isAdministrator!: boolean;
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
