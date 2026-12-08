import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';
import { TEnv } from '../config/env.schema';

export interface IMailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * nodemailer waits up to minutes for a mail server by default. A request that sends a mail must
 * not hang that long on one that does not answer: after this, sending fails.
 */
const SMTP_TIMEOUT_MS = 10_000;

@Injectable()
export class MailService {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<TEnv, true>) {
    const user = config.get('MAIL_USER', { infer: true });
    const pass = config.get('MAIL_PASS', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.transporter = createTransport({
      host: config.get('MAIL_HOST', { infer: true }),
      port: config.get('MAIL_PORT', { infer: true }),
      secure: config.get('MAIL_SECURE', { infer: true }),
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });
  }

  async send(message: IMailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}
