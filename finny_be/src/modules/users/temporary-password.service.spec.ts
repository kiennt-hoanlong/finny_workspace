import * as argon2 from 'argon2';
import { TemporaryPasswordService } from './temporary-password.service';

describe('TemporaryPasswordService', () => {
  const service = new TemporaryPasswordService();

  it('makes a password of twelve characters with a letter and a digit, never the same twice', async () => {
    const passwords = await Promise.all(Array.from({ length: 20 }, () => service.create()));

    passwords.forEach(({ password }) => {
      expect(password).toMatch(/^[a-zA-Z0-9]{12}$/);
      expect(password).toMatch(/[a-zA-Z]/);
      expect(password).toMatch(/\d/);
      // The characters that are mistaken for each other in a mail are left out.
      expect(password).not.toMatch(/[0O1lI]/);
    });
    expect(new Set(passwords.map(({ password }) => password)).size).toBe(passwords.length);
  });

  it('hands out the hash to store, and an end 24 hours away', async () => {
    const before = Date.now();

    const { password, passwordHash, validUntil } = await service.create();

    await expect(argon2.verify(passwordHash, password)).resolves.toBe(true);
    expect(passwordHash).not.toContain(password);
    expect(validUntil.getTime() - before).toBeGreaterThanOrEqual(24 * 3_600_000);
    expect(validUntil.getTime() - before).toBeLessThan(24 * 3_600_000 + 5000);
  });
});
