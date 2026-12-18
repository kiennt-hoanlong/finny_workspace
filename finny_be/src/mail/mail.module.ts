import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailTransport } from './mail-transport';
import { createMailTransport } from './mail-transport.factory';
import { MailService } from './mail.service';

@Global()
@Module({
  providers: [
    { provide: MailTransport, useFactory: createMailTransport, inject: [ConfigService] },
    MailService,
  ],
  exports: [MailService],
})
export class MailModule {}
