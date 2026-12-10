import { EApiErrorCode } from '@finny/shared';
import { register } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { tokenPairSchema } from './support/schemas';

describe('refresh tokens', () => {
  let app: ITestApp;

  const me = (token: string): Promise<IReply> => app.api.get('/auth/me', { token });
  const refresh = (refreshToken: string): Promise<IReply> =>
    app.api.post('/auth/refresh', { body: { refreshToken } });

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(() => app.close());

  it('hands out a new pair that works', async () => {
    const actor = await register(app);

    const reply = await refresh(actor.refreshToken);

    expect(reply.status).toBe(200);
    const pair = tokenPairSchema.parse(reply.data);
    expect(pair.refreshToken).not.toBe(actor.refreshToken);
    expect((await me(pair.accessToken)).status).toBe(200);
  });

  it('refuses the newest pair too once an exchanged token comes back', async () => {
    const actor = await register(app);
    const pair = tokenPairSchema.parse((await refresh(actor.refreshToken)).data);

    const replay = await refresh(actor.refreshToken);

    expect(replay.status).toBe(401);
    expect(replay.code).toBe(EApiErrorCode.InvalidRefreshToken);
    // Whoever replayed it may hold the newest pair too, so that pair stops working as well.
    expect((await me(pair.accessToken)).status).toBe(401);
    expect((await refresh(pair.refreshToken)).status).toBe(401);
  });

  it('gives out one new pair when the same token is exchanged twice at the same moment', async () => {
    const actor = await register(app);

    const replies = await Promise.all([refresh(actor.refreshToken), refresh(actor.refreshToken)]);

    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 401]);
  });

  it('refuses a token it did not sign', async () => {
    const reply = await refresh('not.a.token');

    expect(reply.status).toBe(401);
    expect(reply.code).toBe(EApiErrorCode.InvalidRefreshToken);
  });
});
