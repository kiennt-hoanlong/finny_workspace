import { EApiErrorCode, EUserRole } from '@finny/shared';
import { AppException } from '../src/common/exceptions/app.exception';
import { UsersService } from '../src/modules/users/users.service';
import { IActor, PASSWORD, register, registerAdmin } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';

const NEW_PASSWORD = 'An0ther!passw0rd';

describe('user administration', () => {
  let app: ITestApp;

  const me = (actor: IActor): Promise<IReply> =>
    app.api.get('/auth/me', { token: actor.accessToken });
  const refresh = (actor: IActor): Promise<IReply> =>
    app.api.post('/auth/refresh', { body: { refreshToken: actor.refreshToken } });
  const patchUser = (admin: IActor, id: string, body: object): Promise<IReply> =>
    app.api.patch(`/users/${id}`, { token: admin.accessToken, body });
  const deleteUser = (admin: IActor, id: string): Promise<IReply> =>
    app.api.delete(`/users/${id}`, { token: admin.accessToken });
  const countAdmins = (): Promise<number> =>
    app.prisma.user.count({ where: { role: EUserRole.Admin } });

  beforeAll(async () => {
    app = await startApp();
  });

  // Each test decides how many administrators exist.
  beforeEach(() => resetDatabase(app.prisma));

  afterAll(() => app.close());

  describe('changes that end sessions', () => {
    it('signs a user out at once when their role changes', async () => {
      const admin = await registerAdmin(app);
      const user = await register(app);

      const reply = await patchUser(admin, user.user.id, { role: EUserRole.Admin });

      expect(reply.status).toBe(200);
      expect((await me(user)).status).toBe(401);
      expect((await refresh(user)).status).toBe(401);
    });

    it('signs a user out at once when their password changes, and the new one works', async () => {
      const admin = await registerAdmin(app);
      const user = await register(app);

      await patchUser(admin, user.user.id, { password: NEW_PASSWORD });

      expect((await me(user)).status).toBe(401);
      const login = (password: string): Promise<IReply> =>
        app.api.post('/auth/login', { body: { email: user.user.email, password } });
      expect((await login(PASSWORD)).code).toBe(EApiErrorCode.InvalidCredentials);
      expect((await login(NEW_PASSWORD)).status).toBe(200);
    });

    it('leaves the sessions alone when only the name changes', async () => {
      const admin = await registerAdmin(app);
      const user = await register(app);

      await patchUser(admin, user.user.id, { name: 'Renamed' });

      const reply = await me(user);
      expect(reply.status).toBe(200);
      expect(reply.data).toMatchObject({ name: 'Renamed' });
    });

    it('refuses the tokens of a deleted user', async () => {
      const admin = await registerAdmin(app);
      const user = await register(app);

      expect((await deleteUser(admin, user.user.id)).status).toBe(204);

      expect((await me(user)).status).toBe(401);
      expect((await refresh(user)).status).toBe(401);
    });

    it('applies a new role to the requests of sessions opened after it', async () => {
      const admin = await registerAdmin(app);
      const user = await register(app);
      await patchUser(admin, user.user.id, { role: EUserRole.Admin });

      const login = await app.api.post('/auth/login', {
        body: { email: user.user.email, password: PASSWORD },
      });

      const { accessToken } = login.data as { accessToken: string };
      expect((await app.api.get('/users', { token: accessToken })).status).toBe(200);
    });
  });

  describe('the last administrator', () => {
    it('cannot be demoted, and nobody can delete their own account', async () => {
      const admin = await registerAdmin(app);

      const demoted = await patchUser(admin, admin.user.id, { role: EUserRole.User });
      const deleted = await deleteUser(admin, admin.user.id);

      expect(demoted.status).toBe(409);
      expect(demoted.code).toBe(EApiErrorCode.LastAdmin);
      expect(deleted.code).toBe(EApiErrorCode.CannotDeleteSelf);
      await expect(countAdmins()).resolves.toBe(1);
    });

    it('survives two administrators being demoted in the same instant', async () => {
      const users = app.get(UsersService);
      // Several rounds: one lucky ordering must not be what makes this pass.
      for (let round = 1; round <= 5; round += 1) {
        await resetDatabase(app.prisma);
        const [first, second] = [await registerAdmin(app), await registerAdmin(app)];

        const outcomes = await Promise.allSettled([
          users.update(first.user.id, { role: EUserRole.User }),
          users.update(second.user.id, { role: EUserRole.User }),
        ]);

        expect(outcomes.map((outcome) => outcome.status).sort()).toEqual(['fulfilled', 'rejected']);
        const refused = outcomes.find((outcome) => outcome.status === 'rejected');
        // The loser was run again after the winner committed, and then met the rule.
        expect(refused?.reason).toBeInstanceOf(AppException);
        expect((refused?.reason as AppException).code).toBe(EApiErrorCode.LastAdmin);
        await expect(countAdmins()).resolves.toBe(1);
      }
    });

    it('survives one administrator being deleted while the other is demoted', async () => {
      const users = app.get(UsersService);
      for (let round = 1; round <= 5; round += 1) {
        await resetDatabase(app.prisma);
        const [first, second] = [await registerAdmin(app), await registerAdmin(app)];

        const outcomes = await Promise.allSettled([
          users.remove(first.user.id, second.user.id),
          users.update(second.user.id, { role: EUserRole.User }),
        ]);

        expect(outcomes.filter((outcome) => outcome.status === 'fulfilled')).toHaveLength(1);
        await expect(countAdmins()).resolves.toBe(1);
      }
    });
  });
});
