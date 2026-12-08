import { EmailField } from '../../../common/decorators/email-field.decorator';

export class RequestOtpDto {
  @EmailField()
  email!: string;
}
