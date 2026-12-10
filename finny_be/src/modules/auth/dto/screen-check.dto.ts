import {
  EAuditModule,
  EPermissionAction,
  IScreenCheckInput,
  SCREEN_PATH_MAX_LENGTH,
  SCREEN_PATH_PATTERN,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString, Matches, MaxLength } from 'class-validator';

export class ScreenCheckDto implements IScreenCheckInput {
  @ApiProperty({ enum: EAuditModule, example: EAuditModule.Fin03 })
  @IsEnum(EAuditModule)
  module!: EAuditModule;

  @ApiProperty({
    enum: EPermissionAction,
    example: EPermissionAction.Create,
    description: 'A cell of the module in `PERMISSION_CATALOGUE`.',
  })
  @IsEnum(EPermissionAction)
  action!: EPermissionAction;

  @ApiProperty({
    maxLength: SCREEN_PATH_MAX_LENGTH,
    pattern: SCREEN_PATH_PATTERN.source,
    example: '/partners/new',
    description: 'The address of the page, without its query: the rejected line records it.',
  })
  @IsString()
  @MaxLength(SCREEN_PATH_MAX_LENGTH)
  @Matches(SCREEN_PATH_PATTERN)
  path!: string;
}
