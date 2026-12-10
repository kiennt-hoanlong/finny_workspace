import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class SwitchCompanyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  companyId!: string;
}
