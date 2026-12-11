import { IPartnerForeignBank } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { BankResponseDto } from '../../banks/dto/bank-response.dto';
import { IPartnerBankAccountView } from '../partner-bank-account.view';

export class PartnerForeignBankResponseDto implements IPartnerForeignBank {
  @ApiProperty({ example: 'Deutsche Bank' })
  name!: string;

  @ApiProperty({ example: 'DEUTDEFF' })
  swiftCode!: string;
}

/** `IPartnerBankAccount` as a class, so Swagger can describe it. */
export class PartnerBankAccountResponseDto implements IPartnerBankAccountView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: BankResponseDto })
  bank!: BankResponseDto;

  @ApiProperty({
    type: PartnerForeignBankResponseDto,
    nullable: true,
    description: 'The bank itself when `bank` is "Ngân hàng nước ngoài" (QT-27.1 d), else null.',
  })
  foreignBank!: PartnerForeignBankResponseDto | null;

  @ApiProperty({
    example: '0011004567890',
    description:
      'Digits only, or letters and digits at "Ngân hàng nước ngoài". A person\'s shows its last 4 characters (QT-34).',
  })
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
