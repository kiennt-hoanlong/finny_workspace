import { ITokenPair } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from '../../users/dto/user-response.dto';
import { IAuthResult } from '../auth.service';

export class TokenPairResponseDto implements ITokenPair {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ description: 'Single-use: a refresh returns a new pair and voids this one' })
  refreshToken!: string;
}

export class AuthResultResponseDto extends TokenPairResponseDto implements IAuthResult {
  @ApiProperty({ type: UserResponseDto })
  user!: UserResponseDto;
}
