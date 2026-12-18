import { Injectable } from '@nestjs/common';
import { IMailMessage, ISendOptions, MailTransport } from './mail-transport';

/** Sends a mail through whichever service `MAIL_PROVIDER` chose. */
@Injectable()
export class MailService {
  constructor(private readonly transport: MailTransport) {}

  send(message: IMailMessage, options?: ISendOptions): Promise<void> {
    return this.transport.send(message, options);
  }
}
