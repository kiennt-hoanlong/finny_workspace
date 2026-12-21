import { EUserStandingKind, IUserLockResult, IUserStanding } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

class UserStandingResponseDto implements IUserStanding {
  @ApiProperty({ enum: EUserStandingKind })
  kind!: EUserStandingKind;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  departmentId!: string | null;

  @ApiProperty({ type: String, nullable: true })
  departmentName!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  cashSourceId!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'TM-HL Quỹ tiền mặt Hoàn Long' })
  cashSourceLabel!: string | null;
}

export class UserLockResultResponseDto implements IUserLockResult {
  @ApiProperty()
  endedSessionCount!: number;

  @ApiProperty({
    type: [UserStandingResponseDto],
    description: 'Records that still name the locked user (UC 4.5, 5a)',
  })
  standings!: UserStandingResponseDto[];
}
