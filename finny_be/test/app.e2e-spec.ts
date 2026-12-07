import { EApiErrorCode } from '@finny/shared';
import { ITestApp, startApp } from './support/app';

describe('the application, started for real', () => {
  let app: ITestApp;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(() => app.close());

  it('wires its whole module graph and reaches Postgres and Redis', async () => {
    const reply = await app.root.get('/api/health');

    expect(reply.status).toBe(200);
    expect(reply.data).toMatchObject({
      status: 'ok',
      info: { database: { status: 'up' }, redis: { status: 'up' } },
    });
  });

  it('answers an unknown route in the error shape, with a request id', async () => {
    const reply = await app.api.get('/no-such-route');

    expect(reply.status).toBe(404);
    expect(reply.body).toMatchObject({
      success: false,
      statusCode: 404,
      code: EApiErrorCode.NotFound,
      requestId: expect.any(String) as string,
    });
  });

  it('refuses a protected route without a token', async () => {
    const reply = await app.api.get('/users');

    expect(reply.status).toBe(401);
    expect(reply.code).toBe(EApiErrorCode.Unauthenticated);
  });

  it('names every rejected field of an invalid body', async () => {
    const reply = await app.api.post('/auth/login', { body: {} });

    expect(reply.status).toBe(400);
    expect(reply.code).toBe(EApiErrorCode.ValidationFailed);
    expect(reply.body).toMatchObject({ errors: expect.any(Array) as string[] });
  });
});
