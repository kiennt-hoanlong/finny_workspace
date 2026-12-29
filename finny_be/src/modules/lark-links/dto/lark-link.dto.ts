import {
  ELarkLinkSource,
  ILarkLink,
  ILarkLinkCandidate,
  ILarkLinkConfirmation,
  ILarkLinkReturn,
  ILarkLinkStart,
  ILarkLinkNews,
  ILarkLinkStatus,
  ILarkUnlinkRequest,
  ILarkUnlinkResult,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

const TOKEN_MAX_LENGTH = 2000;

/** What Lark put in the address it sent the person back to. */
export class LarkLinkReturnDto implements ILarkLinkReturn {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(TOKEN_MAX_LENGTH)
  code!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(TOKEN_MAX_LENGTH)
  state!: string;
}

export class LarkLinkConfirmationDto implements ILarkLinkConfirmation {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(TOKEN_MAX_LENGTH)
  token!: string;
}

export class LarkUnlinkDto implements ILarkUnlinkRequest {
  @ApiPropertyOptional({ description: '"Đăng xuất Lark trên điện thoại"' })
  @IsOptional()
  @IsBoolean()
  shouldLogoutPhones?: boolean;
}

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class LarkLinkResponseDto implements ILarkLink {
  @ApiProperty()
  displayName!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty()
  openId!: string;

  @ApiProperty({ enum: ELarkLinkSource })
  source!: ELarkLinkSource;

  @ApiProperty()
  canSignIn!: boolean;
}

export class LarkLinkStatusResponseDto implements ILarkLinkStatus {
  @ApiProperty()
  isLarkConnected!: boolean;

  @ApiProperty({ type: LarkLinkResponseDto, nullable: true })
  link!: LarkLinkResponseDto | null;

  @ApiProperty({ type: () => LarkLinkNewsResponseDto, nullable: true })
  linkedSinceLastLogin!: LarkLinkNewsResponseDto | null;
}

export class LarkLinkNewsResponseDto implements ILarkLinkNews {
  @ApiProperty()
  displayName!: string;

  @ApiProperty({ format: 'date-time' })
  at!: string;
}

export class LarkLinkStartResponseDto implements ILarkLinkStart {
  @ApiProperty()
  authorizeUrl!: string;
}

export class LarkLinkCandidateResponseDto implements ILarkLinkCandidate {
  @ApiProperty()
  token!: string;

  @ApiProperty()
  displayName!: string;

  @ApiProperty({ type: String, nullable: true })
  email!: string | null;

  @ApiProperty()
  openId!: string;

  @ApiProperty({ type: String, nullable: true })
  replacesDisplayName!: string | null;
}

export class LarkUnlinkResultResponseDto implements ILarkUnlinkResult {
  @ApiProperty({ type: Boolean, nullable: true })
  hasLoggedOutPhones!: boolean | null;
}
