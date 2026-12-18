import { MailSendError } from './mail-transport';
import { ResendMailTransport } from './resend-mail.transport';

const API_KEY = 're_secret_key';
const FROM = 'Finny <onboarding@resend.dev>';
const message = {
  to: 'qc@mindra.vn',
  subject: 'Finny: mật khẩu tạm',
  text: 'Mật khẩu tạm của bạn là Xk7m2Qp9',
  html: '<p>Mật khẩu tạm của bạn là Xk7m2Qp9</p>',
};

const answer = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const failureOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => {
      throw new Error('expected the send to fail');
    },
    (error: unknown) => error,
  );

describe('ResendMailTransport', () => {
  const fetchMock = jest.spyOn(global, 'fetch');
  const transport = new ResendMailTransport({ apiKey: API_KEY, from: FROM });

  beforeEach(() => {
    fetchMock.mockReset();
  });

  afterAll(() => {
    fetchMock.mockRestore();
  });

  it('posts the message to the Resend API with the key and the sender', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: 'mail-1' }));

    await transport.send(message);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: FROM,
          to: [message.to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    );
  });

  it('passes the idempotency key, so a second send of the same notice mails nothing more', async () => {
    fetchMock.mockResolvedValue(answer(200, { id: 'mail-1' }));

    await transport.send(message, { idempotencyKey: 'notice/notice-1' });

    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(init?.headers).toMatchObject({ 'Idempotency-Key': 'notice/notice-1' });
  });

  it.each([429, 500, 503])('reports status %i as worth trying again', async (status) => {
    fetchMock.mockResolvedValue(answer(status, { name: 'x', message: `status ${status}` }));

    const error = await failureOf(transport.send(message));

    expect(error).toBeInstanceOf(MailSendError);
    expect(error).toMatchObject({
      isRetryable: true,
      message: `Resend ${status}: status ${status}`,
    });
  });

  it.each([400, 403, 422])(
    'reports status %i as lasting: sending again fails the same',
    async (status) => {
      fetchMock.mockResolvedValue(
        answer(status, { name: 'validation_error', message: 'The domain is not verified' }),
      );

      const error = await failureOf(transport.send(message));

      expect(error).toMatchObject({
        isRetryable: false,
        message: `Resend ${status}: The domain is not verified`,
      });
    },
  );

  it('tries again when the same key is still being sent: the next try gets the first answer', async () => {
    fetchMock.mockResolvedValue(
      answer(409, { name: 'concurrent_idempotent_requests', message: 'Request in progress' }),
    );

    const error = await failureOf(transport.send(message, { idempotencyKey: 'notice/notice-1' }));

    expect(error).toMatchObject({ isRetryable: true });
  });

  it('does not try again when the key was used for another mail', async () => {
    fetchMock.mockResolvedValue(
      answer(409, { name: 'invalid_idempotent_request', message: 'Same key, other payload' }),
    );

    const error = await failureOf(transport.send(message, { idempotencyKey: 'notice/notice-1' }));

    expect(error).toMatchObject({ isRetryable: false });
  });

  it('reports an answer that is not JSON by its status alone', async () => {
    fetchMock.mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 }));

    const error = await failureOf(transport.send(message));

    expect(error).toMatchObject({ isRetryable: true, message: 'Resend 502' });
  });

  it('reports a network failure as worth trying again', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const error = await failureOf(transport.send(message));

    expect(error).toMatchObject({ isRetryable: true, message: 'fetch failed' });
  });

  describe('when Resend does not answer', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('gives up after 10 seconds', async () => {
      fetchMock.mockImplementation(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(new Error('This operation was aborted'));
            });
          }),
      );

      const failure = failureOf(transport.send(message));
      await jest.advanceTimersByTimeAsync(9_999);
      expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(false);
      await jest.advanceTimersByTimeAsync(1);

      expect(await failure).toMatchObject({
        isRetryable: true,
        message: 'Resend did not answer within 10000 ms',
      });
    });
  });

  it('never puts the API key or the mail content in the reason', async () => {
    fetchMock.mockResolvedValue(
      answer(401, { name: 'validation_error', message: 'API key is invalid' }),
    );

    const error = await failureOf(transport.send(message));

    expect(String((error as Error).message)).not.toContain(API_KEY);
    expect(String((error as Error).message)).not.toContain('Xk7m2Qp9');
  });
});
