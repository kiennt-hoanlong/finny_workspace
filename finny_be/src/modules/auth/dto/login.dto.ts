import { ILarkOpenRequest, LARK_TICKET_MAX_LENGTH, LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

// Far above the 254 characters an email may have: only keeps absurd inputs from being hashed.
const LOGIN_EMAIL_INPUT_MAX_LENGTH = 1024;

export class LoginDto {
  // Not validated as an email on purpose: a malformed one is answered like a wrong password, so the
  // answer never tells apart inputs (FIN-01 UC 4.1 step 2b).
  @ApiProperty({ example: 'qc@mindra.vn' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(LOGIN_EMAIL_INPUT_MAX_LENGTH)
  email!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(LOGIN_PASSWORD_MAX_LENGTH)
  password!: string;

  /** FIN-04: given to a page opened inside Lark, so the session records the Lark account. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(LARK_TICKET_MAX_LENGTH)
  larkTicket?: string;
}

const LARK_CODE_MAX_LENGTH = 2000;
const TOKEN_MAX_LENGTH = 4000;

/** What a page of Finny sends when it opens inside Lark (FIN-04 UC-04). */
export class LarkOpenDto implements ILarkOpenRequest {
  @ApiPropertyOptional({ description: 'The one-time code Lark gave the page' })
  @IsOptional()
  @IsString()
  @MaxLength(LARK_CODE_MAX_LENGTH)
  code?: string;

  /** Added by the frontend server from its cookie; the page never holds it. */
  @ApiPropertyOptional({ description: 'The refresh token of the session the browser holds' })
  @IsOptional()
  @IsString()
  @MaxLength(TOKEN_MAX_LENGTH)
  refreshToken?: string;
}
