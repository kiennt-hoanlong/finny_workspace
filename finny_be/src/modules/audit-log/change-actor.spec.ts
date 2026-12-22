import { describeChangeActor } from './change-actor';

const line = {
  occurredAt: new Date('2027-01-12T03:05:00.000Z'),
  actorId: 'user-1',
  actorName: 'Nguyễn Văn A',
  before: null,
};

describe('describeChangeActor', () => {
  it('names who changed the record, the one role they hold there, and when', async () => {
    expect(
      await describeChangeActor(line, new Date(), () => Promise.resolve(['CHIEF_ACCOUNTANT'])),
    ).toEqual(['Nguyễn Văn A', 'CHIEF_ACCOUNTANT', '2027-01-12T03:05:00.000Z']);
  });

  it('leaves the role out when they hold several or none there', async () => {
    expect(
      (
        await describeChangeActor(line, new Date(), () =>
          Promise.resolve(['CEO', 'CHIEF_ACCOUNTANT']),
        )
      )[1],
    ).toBe('');
  });

  it('gives only the fallback moment without a line', async () => {
    const fallback = new Date('2027-01-01T00:00:00.000Z');
    expect(await describeChangeActor(null, fallback, () => Promise.resolve([]))).toEqual([
      '',
      '',
      '2027-01-01T00:00:00.000Z',
    ]);
  });
});
