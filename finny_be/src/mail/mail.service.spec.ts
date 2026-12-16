import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { EMailProvider, TMailProvider } from './mail-provider';
import { createMailTransport } from './mail-transport.factory';
import { MailService } from './mail.service';
import { ResendMailTransport } from './resend-mail.transport';
import { SmtpMailTransport } from './smtp-mail.transport';

const configOf = (provider: TMailProvider): ConfigService<TEnv, true> => {
  const values: Partial<TEnv> = {
    MAIL_PROVIDER: provider,
    MAIL_HOST: 'localhost',
    MAIL_PORT: 1025,
    MAIL_SECURE: false,
    MAIL_FROM: 'Finny <no-reply@finny.local>',
    RESEND_API_KEY: 're_test',
  };
  return { get: (key: keyof TEnv) => values[key] } as unknown as ConfigService<TEnv, true>;
};

describe('createMailTransport', () => {
  it('sends through SMTP when MAIL_PROVIDER is smtp', () => {
    expect(createMailTransport(configOf(EMailProvider.Smtp))).toBeInstanceOf(SmtpMailTransport);
  });

  it('sends through Resend when MAIL_PROVIDER is resend', () => {
    expect(createMailTransport(configOf(EMailProvider.Resend))).toBeInstanceOf(ResendMailTransport);
  });
});

describe('MailService', () => {
  it('hands the message and its options to the chosen transport', async () => {
    const transport = { send: jest.fn().mockResolvedValue(undefined) };
    const message = { to: 'qc@mindra.vn', subject: 's', text: 't', html: 'h' };

    await new MailService(transport).send(message, { idempotencyKey: 'notice/1' });

    expect(transport.send).toHaveBeenCalledWith(message, { idempotencyKey: 'notice/1' });
  });
});
