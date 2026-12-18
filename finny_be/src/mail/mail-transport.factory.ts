import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { EMailProvider } from './mail-provider';
import { MailTransport } from './mail-transport';
import { ResendMailTransport } from './resend-mail.transport';
import { SmtpMailTransport } from './smtp-mail.transport';

/** A new provider is one more transport and one more case here; callers stay as they are. */
export const createMailTransport = (config: ConfigService<TEnv, true>): MailTransport => {
  const from = config.get('MAIL_FROM', { infer: true });
  const provider = config.get('MAIL_PROVIDER', { infer: true });
  switch (provider) {
    case EMailProvider.Resend: {
      const apiKey = config.get('RESEND_API_KEY', { infer: true });
      if (!apiKey) {
        // The env schema already refuses this; a test config may not.
        throw new Error('RESEND_API_KEY is required when MAIL_PROVIDER is resend');
      }
      return new ResendMailTransport({ apiKey, from });
    }
    case EMailProvider.Smtp:
      return new SmtpMailTransport({
        host: config.get('MAIL_HOST', { infer: true }),
        port: config.get('MAIL_PORT', { infer: true }),
        secure: config.get('MAIL_SECURE', { infer: true }),
        user: config.get('MAIL_USER', { infer: true }),
        pass: config.get('MAIL_PASS', { infer: true }),
        from,
      });
    default: {
      const unknownProvider: never = provider;
      throw new Error(`Unknown MAIL_PROVIDER: ${String(unknownProvider)}`);
    }
  }
};
