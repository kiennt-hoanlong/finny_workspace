import { ApiProperty } from '@nestjs/swagger';
import { IPartnerBankAccountView } from '../partner-bank-account.view';
import { CodedRefResponseDto } from './coded-ref-response.dto';

/** `IPartnerBankAccount` as a class, so Swagger can describe it. */
export class PartnerBankAccountResponseDto implements IPartnerBankAccountView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: CodedRefResponseDto })
  bank!: CodedRefResponseDto;

  @ApiProperty({ example: '0011004567890', description: 'Digits only.' })
  accountNo!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Empty only on an account written before the holder was asked for.',
  })
  accountHolder!: string | null;

  @ApiProperty({ type: String, nullable: true })
  branch!: string | null;

  @ApiProperty({
    description: 'At most one account of a partner is the default, and only an active one.',
  })
  isDefault!: boolean;

  @ApiProperty({ description: 'An inactive account is kept, but no longer offered for a payment.' })
  isActive!: boolean;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}
