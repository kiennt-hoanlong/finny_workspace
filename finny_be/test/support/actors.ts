import { randomUUID } from 'node:crypto';
import { EUserRole, ITokenPair, IUser } from '@finny/shared';
import { ITestApp } from './app';
import { authResultSchema } from './schemas';

export const PASSWORD = 'Passw0rd!e2e';

export interface IActor extends ITokenPair {
  user: IUser;
  password: string;
}

/** An address no other test uses, so their codes, counters and accounts never meet. */
export const uniqueEmail = (): string => `user-${randomUUID()}@example.com`;

/** The six-digit code of the newest mail sent to `email`. */
export const mailedCode = (app: ITestApp, email: string): string => {
  const mail = app.outbox.findLast((message) => message.to === email);
  const code = /\b\d{6}\b/.exec(mail?.text ?? '')?.[0];
  if (!code) {
    throw new Error(`No mail with a six-digit code was sent to ${email}`);
  }
  return code;
};

/** Registers through the API, the way a visitor does: asks for a code, reads the mail, signs up. */
export const register = async (app: ITestApp, email = uniqueEmail()): Promise<IActor> => {
  const asked = await app.api.post('/auth/register/request-otp', { body: { email } });
  if (asked.status !== 204) {
    throw new Error(`request-otp answered ${asked.status}: ${JSON.stringify(asked.body)}`);
  }
  const reply = await app.api.post('/auth/register', {
    body: { email, password: PASSWORD, name: 'Test User', otp: mailedCode(app, email) },
  });
  if (reply.status !== 201) {
    throw new Error(`register answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
  return { ...authResultSchema.parse(reply.data), password: PASSWORD };
};

/**
 * A registered user promoted to administrator. The role is set in the database, which is how the
 * first administrator of a system comes to be (the seed); the session opened at sign-up stays.
 */
export const registerAdmin = async (app: ITestApp): Promise<IActor> => {
  const actor = await register(app);
  await app.prisma.user.update({ where: { id: actor.user.id }, data: { role: EUserRole.Admin } });
  return { ...actor, user: { ...actor.user, role: EUserRole.Admin } };
};
