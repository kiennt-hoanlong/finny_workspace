import { createTransport, Transporter } from 'nodemailer';
import { IMailMessage, MailSendError, MailTransport } from './mail-transport';

export interface ISmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
}

/**
 * nodemailer waits up to minutes for a mail server by default. A request that sends a mail must
 * not hang that long on one that does not answer: after this, sending fails.
 */
const SMTP_TIMEOUT_MS = 10_000;

/** A refused connection comes without a message, only with a code. */
const reasonOf = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const { code } = error as { code?: unknown };
  return error.message || (typeof code === 'string' ? code : error.name);
};

export class SmtpMailTransport extends MailTransport {
  private readonly transporter: Transporter;

  constructor(private readonly settings: ISmtpSettings) {
    super();
    const { host, port, secure, user, pass } = settings;
    this.transporter = createTransport({
      host,
      port,
      secure,
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }

  /** SMTP has no idempotency key: the mail is sent as is. */
  async send(message: IMailMessage): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.settings.from, ...message });
    } catch (error) {
      // An SMTP server answers too little to tell a lasting refusal from a passing one.
      throw new MailSendError(reasonOf(error), true);
    }
  }
}
