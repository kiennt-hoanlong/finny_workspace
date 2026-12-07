import { EApiErrorCode, EUserRole } from '@finny/shared';
import { mailedCode, PASSWORD, register, uniqueEmail } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { tokenPairSchema, userSchema } from './support/schemas';

const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS);

describe('signing up, signing in and sessions', () => {
  let app: ITestApp;

  const me = (token: string): Promise<IReply> => app.api.get('/auth/me', { token });
  const login = (email: string, password = PASSWORD): Promise<IReply> =>
    app.api.post('/auth/login', { body: { email, password } });
  const refresh = (refreshToken: string): Promise<IReply> =>
    app.api.post('/auth/refresh', { body: { refreshToken } });
  const logout = (token: string): Promise<IReply> => app.api.post('/auth/logout', { token });

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(() => app.close());

  describe('registration', () => {
    it('creates the account from the emailed code and signs the user in', async () => {
      const actor = await register(app);

      const reply = await me(actor.accessToken);

      expect(reply.status).toBe(200);
      expect(userSchema.parse(reply.data)).toMatchObject({
        id: actor.user.id,
        email: actor.user.email,
        role: EUserRole.User,
      });
    });

    it('lets one code create one account when two sign-ups use it at the same moment', async () => {
      const email = uniqueEmail();
      await app.api.post('/auth/register/request-otp', { body: { email } });
      const body = { email, password: PASSWORD, name: 'Twin', otp: mailedCode(app, email) };

      const replies = await Promise.all([
        app.api.post('/auth/register', { body }),
        app.api.post('/auth/register', { body }),
      ]);

      expect(replies.map((reply) => reply.status).sort()).toEqual([201, 400]);
      expect(replies.find((reply) => reply.status === 400)?.code).toBe(EApiErrorCode.OtpInvalid);
      await expect(app.prisma.user.count({ where: { email } })).resolves.toBe(1);
    });
  });

  describe('several devices', () => {
    it('keeps each login as its own session: ending one leaves the other signed in', async () => {
      const actor = await register(app);
      const phone = tokenPairSchema.parse((await login(actor.user.email)).data);
      const laptop = tokenPairSchema.parse((await login(actor.user.email)).data);

      expect((await logout(phone.accessToken)).status).toBe(204);

      expect((await me(phone.accessToken)).status).toBe(401);
      expect((await me(laptop.accessToken)).status).toBe(200);
    });
  });

  describe('logout', () => {
    it('refuses both tokens of the session from the next request on', async () => {
      const actor = await register(app);

      await logout(actor.accessToken);

      expect((await me(actor.accessToken)).status).toBe(401);
      const reply = await refresh(actor.refreshToken);
      expect(reply.status).toBe(401);
      expect(reply.code).toBe(EApiErrorCode.InvalidRefreshToken);
    });
  });

  describe('refresh', () => {
    it('hands out a new pair that works', async () => {
      const actor = await register(app);

      const reply = await refresh(actor.refreshToken);

      expect(reply.status).toBe(200);
      const pair = tokenPairSchema.parse(reply.data);
      expect(pair.refreshToken).not.toBe(actor.refreshToken);
      expect((await me(pair.accessToken)).status).toBe(200);
    });

    it('ends the session when a refresh token that was already exchanged comes back', async () => {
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

  describe('too many wrong passwords', () => {
    it('checks at most LOGIN_MAX_ATTEMPTS passwords of a burst, then refuses even the right one', async () => {
      const actor = await register(app);
      const burstSize = MAX_ATTEMPTS + 3;

      const burst = await Promise.all(
        Array.from({ length: burstSize }, () => login(actor.user.email, 'Wrong-passw0rd')),
      );

      const codes = burst.map((reply) => reply.code);
      // The last allowed try answers "locked" too: it is the one that locks the address.
      expect(codes.filter((code) => code === EApiErrorCode.InvalidCredentials)).toHaveLength(
        MAX_ATTEMPTS - 1,
      );
      expect(codes.filter((code) => code === EApiErrorCode.LoginLocked)).toHaveLength(
        burstSize - (MAX_ATTEMPTS - 1),
      );
      const withRightPassword = await login(actor.user.email);
      expect(withRightPassword.status).toBe(429);
      expect(withRightPassword.code).toBe(EApiErrorCode.LoginLocked);
    });

    it('gives the tries back after a right password', async () => {
      const actor = await register(app);
      await login(actor.user.email, 'Wrong-passw0rd');

      expect((await login(actor.user.email)).status).toBe(200);

      // Had the wrong try above still counted, this run of wrong ones would end in a lock.
      for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt += 1) {
        const reply = await login(actor.user.email, 'Wrong-passw0rd');
        expect(reply.code).toBe(EApiErrorCode.InvalidCredentials);
      }
    });
  });
});
