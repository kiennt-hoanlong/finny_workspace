import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { LarkError } from './lark-error';
import { LarkService } from './lark.service';

const BASE_URL = 'https://open.larksuite.com';
const TOKEN_URL = `${BASE_URL}/open-apis/auth/v3/tenant_access_token/internal`;
const MESSAGES_URL = `${BASE_URL}/open-apis/im/v1/messages?receive_id_type=email`;
const NOW = new Date('2027-01-05T02:15:00.000Z');
const message = {
  receiveIdType: 'email' as const,
  receiveId: 'qc@mindra.vn',
  text: 'Finny: thông báo kiểm soát',
  uuid: 'notice/1',
};

const answer = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const tokenAnswer = (token = 't-first'): Response =>
  answer(200, { code: 0, msg: 'ok', tenant_access_token: token, expire: 7200 });
const sentAnswer = (): Response =>
  answer(200, { code: 0, msg: 'success', data: { message_id: 'om_8f2c41d7' } });

const serviceWith = (env: Partial<TEnv>): LarkService =>
  new LarkService({
    get: (key: keyof TEnv) => ({ LARK_BASE_URL: BASE_URL, ...env })[key],
  } as unknown as ConfigService<TEnv, true>);

const failureOf = (promise: Promise<unknown>): Promise<LarkError> =>
  promise.then(
    () => {
      throw new Error('expected the send to fail');
    },
    (error: LarkError) => error,
  );

describe('LarkService', () => {
  const fetchMock = jest.spyOn(global, 'fetch');
  let service: LarkService;

  beforeEach(() => {
    fetchMock.mockReset();
    jest.useFakeTimers({ now: NOW });
    service = serviceWith({ LARK_APP_ID: 'cli_a61f0c', LARK_APP_SECRET: 'app-secret' });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    fetchMock.mockRestore();
  });

  it('takes a token with the app id and secret, then posts the text with it', async () => {
    fetchMock.mockResolvedValueOnce(tokenAnswer()).mockResolvedValueOnce(sentAnswer());

    await expect(service.sendText(message)).resolves.toEqual({ messageId: 'om_8f2c41d7' });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      TOKEN_URL,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ app_id: 'cli_a61f0c', app_secret: 'app-secret' }),
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      MESSAGES_URL,
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Authorization: 'Bearer t-first',
        },
        body: JSON.stringify({
          receive_id: 'qc@mindra.vn',
          msg_type: 'text',
          content: JSON.stringify({ text: 'Finny: thông báo kiểm soát' }),
          uuid: 'notice/1',
        }),
      }),
    );
  });

  it('uses one token for the sends of half an hour, then takes a new one', async () => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(url === TOKEN_URL ? tokenAnswer() : sentAnswer()),
    );
    const tokenRequests = (): number =>
      fetchMock.mock.calls.filter(([url]) => url === TOKEN_URL).length;

    await service.sendText(message);
    await service.sendText(message);
    expect(tokenRequests()).toBe(1);

    jest.setSystemTime(NOW.getTime() + 30 * 60_000);
    await service.sendText(message);
    expect(tokenRequests()).toBe(2);
  });

  it('asks for one token when several sends start at once', async () => {
    fetchMock.mockImplementation((url) =>
      Promise.resolve(url === TOKEN_URL ? tokenAnswer() : sentAnswer()),
    );

    await Promise.all([service.sendText(message), service.sendText(message)]);

    expect(fetchMock.mock.calls.filter(([url]) => url === TOKEN_URL)).toHaveLength(1);
  });

  it('sends nothing, and says why, when the app is not set up', async () => {
    const error = await failureOf(serviceWith({}).sendText(message));

    expect(error).toBeInstanceOf(LarkError);
    expect(error.isRetryable).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [230013, 'Bot has NO availability to this user', false],
    [230025, 'The message is too long', false],
    [230020, 'chat rate limited', true],
    [230049, 'The message is being sent', true],
    [5000, 'internal error', true],
  ])(
    'reads the refusal %i of a send and whether another try may pass',
    async (code, msg, retry) => {
      fetchMock
        .mockResolvedValueOnce(tokenAnswer())
        .mockResolvedValueOnce(answer(400, { code, msg }));

      const error = await failureOf(service.sendText(message));

      expect(error).toMatchObject({ message: `Lark ${code}: ${msg}`, code, isRetryable: retry });
    },
  );

  it('takes a new token after Lark refused the one it had', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer('t-first'))
      .mockResolvedValueOnce(answer(400, { code: 99991663, msg: 'Invalid access token' }))
      .mockResolvedValueOnce(tokenAnswer('t-second'))
      .mockResolvedValueOnce(sentAnswer());

    const error = await failureOf(service.sendText(message));
    expect(error.isRetryable).toBe(true);
    await service.sendText(message);

    expect(fetchMock.mock.calls[3]?.[1]?.headers).toMatchObject({
      Authorization: 'Bearer t-second',
    });
  });

  it('fails for good when Lark refuses the app secret', async () => {
    fetchMock.mockResolvedValueOnce(answer(200, { code: 10014, msg: 'app secret invalid' }));

    const error = await failureOf(service.sendText(message));

    expect(error).toMatchObject({ code: 10014, isRetryable: false });
  });

  it('may pass later when Lark is busy, cannot be reached or answers a page', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockResolvedValueOnce(
        answer(429, { code: 99991400, msg: 'request trigger frequency limit' }),
      )
      .mockRejectedValueOnce(new Error('fetch failed'))
      .mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const error = await failureOf(service.sendText(message));
      expect(error.isRetryable).toBe(true);
    }
  });

  it('gives up after ten seconds without an answer', async () => {
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('This operation was aborted'));
          });
        }),
    );

    const failure = failureOf(service.sendText(message));
    await jest.advanceTimersByTimeAsync(10_000);

    await expect(failure).resolves.toMatchObject({
      message: 'Lark did not answer within 10000 ms',
      isRetryable: true,
    });
  });

  it('refuses a uuid longer than Lark takes, before calling Lark', async () => {
    const error = await failureOf(service.sendText({ ...message, uuid: 'x'.repeat(51) }));

    expect(error.isRetryable).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
