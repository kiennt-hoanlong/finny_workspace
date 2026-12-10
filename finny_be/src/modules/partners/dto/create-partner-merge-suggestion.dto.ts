import { ICreatePartnerMergeSuggestionInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreatePartnerMergeSuggestionDto implements ICreatePartnerMergeSuggestionInput {
  @ApiProperty({
    format: 'uuid',
    description: 'The partner whose page the suggestion is made on.',
  })
  @IsUUID()
  firstPartnerId!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The other partner. Neither may be merged, and the two must differ.',
  })
  @IsUUID()
  secondPartnerId!: string;
}
