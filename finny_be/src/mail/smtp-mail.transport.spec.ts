import { createTransport } from 'nodemailer';
import { MailSendError } from './mail-transport';
import { SmtpMailTransport } from './smtp-mail.transport';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const message = { to: 'qc@mindra.vn', subject: 'Finny: mật khẩu tạm', text: 'x', html: '<p>x</p>' };

describe('SmtpMailTransport', () => {
  const sendMail = jest.fn();

  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(createTransport).mockReturnValue({ sendMail } as never);
  });

  const build = (auth: { user?: string; pass?: string } = {}): SmtpMailTransport =>
    new SmtpMailTransport({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      from: 'Finny <no-reply@finny.local>',
      ...auth,
    });

  it('sends the message from the configured address, with a timeout on every step', async () => {
    await build({ user: 'u', pass: 'p' }).send(message);

    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example.com',
        port: 465,
        secure: true,
        auth: { user: 'u', pass: 'p' },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 10_000,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith({ from: 'Finny <no-reply@finny.local>', ...message });
  });

  it('logs in only when both user and password are set (the local mail catcher needs neither)', () => {
    build({ user: 'u' });

    expect(createTransport).toHaveBeenCalledWith(
      expect.not.objectContaining({ auth: expect.anything() as object }),
    );
  });

  it('reports a refused connection as a failure worth trying again', async () => {
    sendMail.mockRejectedValue(Object.assign(new Error(''), { code: 'ECONNREFUSED' }));

    const error = await build()
      .send(message)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(MailSendError);
    expect(error).toMatchObject({ message: 'ECONNREFUSED', isRetryable: true });
  });
});
