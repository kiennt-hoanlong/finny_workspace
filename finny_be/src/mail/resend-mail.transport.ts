import { z } from 'zod';
import { IMailMessage, ISendOptions, MailSendError, MailTransport } from './mail-transport';

export interface IResendSettings {
  apiKey: string;
  from: string;
}

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';
const RESEND_TIMEOUT_MS = 10_000;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR = 500;

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const resendErrorSchema = z.object({ name: z.string().optional(), message: z.string() });

// Another request with the same idempotency key is still running: a later try gets its answer.
const CONCURRENT_IDEMPOTENT_REQUESTS = 'concurrent_idempotent_requests';

interface IRefusal {
  reason: string;
  isRetryable: boolean;
}

/** Too many requests and server errors pass; any other refusal answers the same next time. */
const isRetryableStatus = (status: number): boolean =>
  status === HTTP_TOO_MANY_REQUESTS || status >= HTTP_SERVER_ERROR;

const readRefusal = async (response: Response): Promise<IRefusal> => {
  const statusOnly = {
    reason: `Resend ${response.status}`,
    isRetryable: isRetryableStatus(response.status),
  };
  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    // A proxy in front of Resend may answer with a page: the status says enough.
    return statusOnly;
  }
  const parsed = resendErrorSchema.safeParse(body);
  if (!parsed.success) {
    return statusOnly;
  }
  return {
    reason: `${statusOnly.reason}: ${parsed.data.message}`,
    isRetryable: statusOnly.isRetryable || parsed.data.name === CONCURRENT_IDEMPOTENT_REQUESTS,
  };
};

/** Sends through the Resend HTTP API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendMailTransport extends MailTransport {
  constructor(private readonly settings: IResendSettings) {
    super();
  }

  async send(message: IMailMessage, options: ISendOptions = {}): Promise<void> {
    const controller = new AbortController();
    // Bounds the whole exchange, reading an error answer included.
    const timer = setTimeout(() => {
      controller.abort();
    }, RESEND_TIMEOUT_MS);
    try {
      const response = await this.post(message, options, controller.signal);
      if (!response.ok) {
        const { reason, isRetryable } = await readRefusal(response);
        throw new MailSendError(reason, isRetryable);
      }
    } catch (error) {
      if (error instanceof MailSendError) {
        throw error;
      }
      // Whether Resend got the mail is unknown; the idempotency key makes another try safe.
      const reason = controller.signal.aborted
        ? `Resend did not answer within ${RESEND_TIMEOUT_MS} ms`
        : reasonOf(error);
      throw new MailSendError(reason, true);
    } finally {
      clearTimeout(timer);
    }
  }

  private post(
    message: IMailMessage,
    options: ISendOptions,
    signal: AbortSignal,
  ): Promise<Response> {
    return fetch(RESEND_EMAILS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.settings.apiKey}`,
        'Content-Type': 'application/json',
        ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: this.settings.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal,
    });
  }
}
