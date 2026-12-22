import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { sampleEntryRefusal, toSampleEntryWriteError } from './sample-entry.errors';

const uniqueError = (target: unknown) =>
  new Prisma.PrismaClientKnownRequestError('Rejected by the database', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { modelName: 'SampleEntry', target },
  });

const answerOf = (error: unknown) => {
  const mapped = toSampleEntryWriteError(error, 'NV001');
  return mapped instanceof AppException
    ? [mapped.getStatus(), mapped.code, mapped.mentions]
    : mapped;
};

describe('toSampleEntryWriteError', () => {
  it.each([
    ['the index on the code', ['code']],
    ['the index ignoring case', ['upper(code::text)']],
    ['the index ignoring case, by name', 'sample_entries_code_ci_key'],
  ])('E07 answers 4a naming the code when %s refuses the write', (_, target) => {
    expect(answerOf(uniqueError(target))).toEqual([
      HttpStatus.CONFLICT,
      EApiErrorCode.SampleEntryCodeTaken,
      ['NV001'],
    ]);
  });

  it('passes any other error on', () => {
    const error = new Error('down');
    expect(toSampleEntryWriteError(error, 'NV001')).toBe(error);
  });
});

describe('sampleEntryRefusal', () => {
  it('answers 400 for a refusal of the input alone, 409 for one of what is stored', () => {
    expect(
      sampleEntryRefusal({ code: EApiErrorCode.SampleEntryNameRequired, mentions: [] }).getStatus(),
    ).toBe(HttpStatus.BAD_REQUEST);
    expect(
      sampleEntryRefusal({ code: EApiErrorCode.SampleEntrySeeded, mentions: [] }).getStatus(),
    ).toBe(HttpStatus.CONFLICT);
  });
});
