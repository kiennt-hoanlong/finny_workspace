import { ConfigService } from '@nestjs/config';
import { TEnv } from '../config/env.schema';
import { LarkClient, larkAnswerSchema } from './lark-client';
import { ELarkFailure, LarkError } from './lark-error';

const BASE_URL = 'https://open.larksuite.com';
const TOKEN_URL = `${BASE_URL}/open-apis/auth/v3/tenant_access_token/internal`;
const PATH = '/open-apis/im/v1/messages';
const NOW = new Date('2027-01-05T02:15:00.000Z');
const request = { method: 'POST' as const, path: PATH, body: { a: 1 }, schema: larkAnswerSchema };

const answer = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const tokenAnswer = (token = 't-first'): Response =>
  answer(200, { code: 0, msg: 'ok', tenant_access_token: token, expire: 7200 });
const ok = (): Response => answer(200, { code: 0, msg: 'success' });

const clientWith = (env: Partial<TEnv>): LarkClient =>
  new LarkClient({
    get: (key: keyof TEnv) =>
      ({ LARK_BASE_URL: BASE_URL, LARK_TIMEOUT_SECONDS: 10, ...env })[key as 'LARK_BASE_URL'],
  } as unknown as ConfigService<TEnv, true>);

const failureOf = (promise: Promise<unknown>): Promise<LarkError> =>
  promise.then(
    () => {
      throw new Error('expected the request to fail');
    },
    (error: LarkError) => error,
  );

describe('LarkClient', () => {
  const fetchMock = jest.spyOn(global, 'fetch');
  let client: LarkClient;

  beforeEach(() => {
    fetchMock.mockReset();
    jest.useFakeTimers({ now: NOW });
    client = clientWith({ LARK_APP_ID: 'cli_a61f0c', LARK_APP_SECRET: 'app-secret' });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  afterAll(() => {
    fetchMock.mockRestore();
  });

  it('takes a token with the app id and secret, then makes the request with it', async () => {
    fetchMock.mockResolvedValueOnce(tokenAnswer()).mockResolvedValueOnce(ok());

    await client.call(request);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      TOKEN_URL,
      expect.objectContaining({
        body: JSON.stringify({ app_id: 'cli_a61f0c', app_secret: 'app-secret' }),
      }),
    );
    const [url, init] = fetchMock.mock.calls[1] ?? [];
    expect(url).toBe(`${BASE_URL}${PATH}`);
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer t-first');
  });

  it('keeps a token for half an hour, then takes a new one', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockResolvedValueOnce(ok())
      .mockResolvedValueOnce(ok())
      .mockResolvedValueOnce(tokenAnswer('t-second'))
      .mockResolvedValueOnce(ok());

    await client.call(request);
    jest.setSystemTime(new Date(NOW.getTime() + 29 * 60_000));
    await client.call(request);
    jest.setSystemTime(new Date(NOW.getTime() + 31 * 60_000));
    await client.call(request);

    expect(fetchMock.mock.calls.filter(([url]) => url === TOKEN_URL)).toHaveLength(2);
  });

  it('says so, and asks Lark nothing, when the app id and its secret are not set', async () => {
    const error = await failureOf(clientWith({}).call(request));

    expect(error.kind).toBe(ELarkFailure.NotConfigured);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('takes a refused app secret for wrong credentials', async () => {
    fetchMock.mockResolvedValueOnce(answer(200, { code: 10014, msg: 'app secret invalid' }));

    const error = await failureOf(client.call(request));

    expect(error.kind).toBe(ELarkFailure.Credentials);
    expect(error.code).toBe(10014);
  });

  it('replaces a token Lark no longer accepts and makes the request once more', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockResolvedValueOnce(answer(400, { code: 99991663, msg: 'Invalid access token' }))
      .mockResolvedValueOnce(tokenAnswer('t-second'))
      .mockResolvedValueOnce(ok());

    await expect(client.call(request)).resolves.toMatchObject({ code: 0 });
    const [, init] = fetchMock.mock.calls[3] ?? [];
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer t-second');
  });

  it('takes a new token that is refused too for wrong credentials', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockResolvedValueOnce(answer(400, { code: 99991663, msg: 'Invalid access token' }))
      .mockResolvedValueOnce(tokenAnswer('t-second'))
      .mockResolvedValueOnce(answer(400, { code: 99991663, msg: 'Invalid access token' }));

    expect((await failureOf(client.call(request))).kind).toBe(ELarkFailure.Credentials);
  });

  it.each([
    [99991672, ELarkFailure.Permission],
    [230006, ELarkFailure.Permission],
    [230020, ELarkFailure.Unreachable],
    [230049, ELarkFailure.Silent],
    [230001, ELarkFailure.Refused],
    [230013, ELarkFailure.Refused],
  ])('tells code %d as "%s"', async (code, kind) => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockResolvedValueOnce(answer(400, { code, msg: 'no' }));

    const error = await failureOf(client.call(request));

    expect(error.kind).toBe(kind);
    expect(error.code).toBe(code);
  });

  it('takes "too many requests" for a request that did nothing', async () => {
    fetchMock.mockResolvedValueOnce(tokenAnswer()).mockResolvedValueOnce(answer(429, {}));

    expect((await failureOf(client.call(request))).kind).toBe(ELarkFailure.Unreachable);
  });

  it('does not know whether a request was done when Lark answers with a server error', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockResolvedValueOnce(new Response('<html>Bad gateway</html>', { status: 502 }));

    expect((await failureOf(client.call(request))).kind).toBe(ELarkFailure.Silent);
  });

  it('knows nothing was done when no connection was made', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockRejectedValueOnce(
        Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } }),
      );

    expect((await failureOf(client.call(request))).kind).toBe(ELarkFailure.Unreachable);
  });

  it('does not know whether a request was done when the connection broke on the way', async () => {
    fetchMock
      .mockResolvedValueOnce(tokenAnswer())
      .mockRejectedValueOnce(
        Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } }),
      );

    expect((await failureOf(client.call(request))).kind).toBe(ELarkFailure.Silent);
  });

  const hang = (_url: unknown, init?: RequestInit): Promise<Response> =>
    new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => {
        reject(new DOMException('aborted', 'AbortError'));
      });
    });

  it('gives up after ten seconds: Lark may still have done the request', async () => {
    fetchMock.mockResolvedValueOnce(tokenAnswer()).mockImplementationOnce(hang);

    const failure = failureOf(client.call(request));
    await jest.advanceTimersByTimeAsync(10_000);

    expect((await failure).kind).toBe(ELarkFailure.Silent);
  });

  it('knows nothing left when the token itself did not come in ten seconds', async () => {
    fetchMock.mockImplementationOnce(hang);

    const failure = failureOf(client.call(request));
    await jest.advanceTimersByTimeAsync(10_000);

    expect((await failure).kind).toBe(ELarkFailure.Unreachable);
  });

  it('asks for one token when several requests start together', async () => {
    fetchMock.mockResolvedValueOnce(tokenAnswer()).mockImplementation(() => Promise.resolve(ok()));

    await Promise.all([client.call(request), client.call(request), client.call(request)]);

    expect(fetchMock.mock.calls.filter(([url]) => url === TOKEN_URL)).toHaveLength(1);
  });
});
