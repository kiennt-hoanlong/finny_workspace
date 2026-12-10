import { EPartnerKind, EPartnerSource, EPartnerStatus } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IPartnerView } from '../partner.view';
import { CodedRefResponseDto } from './coded-ref-response.dto';

/** `IPartnerView` as a class, so Swagger can describe it. */
export class PartnerResponseDto implements IPartnerView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'NCC0001' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  shortName!: string | null;

  @ApiProperty({
    type: [String],
    description: 'Other names the partner is known by, in alphabetical order.',
  })
  aliases!: string[];

  @ApiProperty({ enum: EPartnerKind })
  kind!: EPartnerKind;

  @ApiProperty()
  isCustomer!: boolean;

  @ApiProperty()
  isSupplier!: boolean;

  @ApiProperty({ type: String, nullable: true })
  taxCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  address!: string | null;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty({ type: String, nullable: true, format: 'email' })
  email!: string | null;

  @ApiProperty({ type: String, nullable: true })
  contactName!: string | null;

  @ApiProperty({ description: 'Days the partner has to pay, unless a company sets its own term.' })
  creditDays!: number;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({ enum: EPartnerStatus })
  status!: EPartnerStatus;

  @ApiProperty({ enum: EPartnerSource })
  source!: EPartnerSource;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'The company this partner is: transactions with it are internal.',
  })
  internalCompany!: CodedRefResponseDto | null;

  @ApiProperty({
    type: CodedRefResponseDto,
    nullable: true,
    description: 'Set exactly when `status` is `MERGED`: the partner that replaced this one.',
  })
  mergedInto!: CodedRefResponseDto | null;

  @ApiProperty({ type: [CodedRefResponseDto], description: 'In the order of their codes.' })
  groups!: CodedRefResponseDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}
