import { EMAIL_MAX_LENGTH, normalizeEmail } from '@finny/shared';
import { z } from 'zod';

/** A setup that cannot go on. The message is for the person running the script. */
export class SetupError extends Error {}

const personSchema = z.strictObject({
  employeeCode: z.string().trim().min(1).max(20),
  fullName: z.string().trim().min(1).max(100),
  // Normalised first: a stray space or capital in the file must not make a second account.
  email: z.string().transform(normalizeEmail).pipe(z.email().max(EMAIL_MAX_LENGTH)),
  hireDate: z.iso.date(),
});

const code = z.string().trim().min(1).max(20);

/**
 * What the company supplies for the setup (FIN-01 QT-47.2 c, QT-47.3 e): who the eight people
 * are, and the department codes. Everything else of the setup is fixed by the specification.
 */
export const setupDataSchema = z
  .strictObject({
    people: z.strictObject({
      ceoHoanLong: personSchema,
      chiefAccountant: personSchema,
      hrHead: personSchema,
      salesHead: personSchema,
      directorMindra: personSchema,
      strategyHead: personSchema,
      qcHead: personSchema,
      administrator: personSchema,
    }),
    departmentCodes: z.strictObject({
      hoanLong: z.strictObject({ board: code, chiefAccountant: code, hr: code, sales: code }),
      mindra: z.strictObject({ board: code, strategy: code, development: code, qc: code }),
    }),
  })
  .refine(
    ({ people }) => {
      const emails = Object.values(people).map((person) => person.email);
      return new Set(emails).size === emails.length;
    },
    { path: ['people'], error: 'every person needs an email of their own' },
  );

export type TSetupData = z.infer<typeof setupDataSchema>;
export type TPersonKey = keyof TSetupData['people'];

export const parseSetupData = (input: unknown): TSetupData => {
  const result = setupDataSchema.safeParse(input);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new SetupError(`The setup data is not valid: ${details}`);
  }
  return result.data;
};
