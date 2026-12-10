import { IPartnerRevealedNumbers } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';

export class PartnerRevealedAccountDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: '0011004567890' })
  accountNo!: string;
}

/** QT-34 b: the numbers in full, for "Hiện" on the partner page. */
export class PartnerRevealedNumbersResponseDto implements IPartnerRevealedNumbers {
  @ApiProperty({ type: String, nullable: true, example: '001090012345' })
  identityNo!: string | null;

  @ApiProperty({ type: [String], example: ['B1234567'] })
  otherIdentityNos!: string[];

  @ApiProperty({ type: String, nullable: true, example: '8001234567' })
  taxCode!: string | null;

  @ApiProperty({ type: [PartnerRevealedAccountDto], description: 'The default account first' })
  bankAccounts!: PartnerRevealedAccountDto[];
}
