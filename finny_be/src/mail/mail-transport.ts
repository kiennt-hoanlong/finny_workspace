export interface IMailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface ISendOptions {
  /**
   * The same key on two sends means one mail: a provider that supports it delivers the second
   * send as the first instead of mailing again. Providers without it ignore the key.
   */
  idempotencyKey?: string;
}

/** Why a mail did not leave, and whether sending it again may work. */
export class MailSendError extends Error {
  constructor(
    message: string,
    readonly isRetryable: boolean,
  ) {
    super(message);
    this.name = MailSendError.name;
  }
}

/**
 * One mail service (an SMTP server, Resend, ...). Every implementation waits a bounded time and
 * fails with a `MailSendError`, so callers never depend on which service sends.
 */
export abstract class MailTransport {
  abstract send(message: IMailMessage, options?: ISendOptions): Promise<void>;
}
