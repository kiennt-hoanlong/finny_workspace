import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseSetupData, SetupError } from './setup-data.schema';

const sample = (): Record<string, Record<string, Record<string, string>>> =>
  JSON.parse(
    readFileSync(path.resolve(__dirname, '../../../prisma/setup-data.example.json'), 'utf8'),
  ) as Record<string, Record<string, Record<string, string>>>;

const messageOf = (input: unknown): string => {
  try {
    parseSetupData(input);
    return '';
  } catch (error) {
    return error instanceof SetupError ? error.message : `not a SetupError: ${String(error)}`;
  }
};

describe('parseSetupData', () => {
  it('accepts the example file and stores emails the way a login looks them up', () => {
    const data = sample();
    data.people!.qcHead!.email = '  QC@Mindra.vn ';

    expect(parseSetupData(data).people.qcHead.email).toBe('qc@mindra.vn');
  });

  it.each([
    [
      'a missing person',
      (data: ReturnType<typeof sample>) => delete data.people!.qcHead,
      'people.qcHead',
    ],
    [
      'a person nobody asked for',
      (data: ReturnType<typeof sample>) => {
        data.people!.intern = data.people!.qcHead!;
      },
      'people',
    ],
    [
      'a date that is not one',
      (data: ReturnType<typeof sample>) => {
        data.people!.qcHead!.hireDate = '01/01/2026';
      },
      'people.qcHead.hireDate',
    ],
    [
      'a missing department code',
      (data: ReturnType<typeof sample>) => delete data.departmentCodes!.mindra!.qc,
      'departmentCodes.mindra.qc',
    ],
    [
      'two people with one email, whatever its case',
      (data: ReturnType<typeof sample>) => {
        data.people!.qcHead!.email = 'QuanTri@Mindra.vn';
      },
      'every person needs an email of their own',
    ],
  ])('names what is wrong with %s', (_case, change, expected) => {
    const data = sample();
    change(data);

    expect(messageOf(data)).toContain(expected);
  });

  it('refuses what is not an object at all', () => {
    expect(messageOf('people')).toContain('The setup data is not valid');
  });
});
