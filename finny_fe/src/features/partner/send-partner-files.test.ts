import { EApiErrorCode } from '@finny/shared';

import { ApiError } from '@/lib';
import { duplicatePartnerFileFixture, uploadedPartnerFileFixture } from '@/test-utils';

import { sendPartnerFiles } from './send-partner-files';

import type { TChosenPartnerFile } from './send-partner-files';

const chosen = (name: string): TChosenPartnerFile => ({
  file: new File([name], name),
  category: null,
  note: null,
});

const refused = (code: EApiErrorCode): ApiError => new ApiError(409, 'Refused', { code });

/** Steps that all go well, told in order. */
const makeSteps = () => {
  const told: string[] = [];
  return {
    told,
    steps: {
      onStart: ({ name }: File) => {
        told.push(`start ${name}`);
      },
      upload: vi.fn(async ({ name }: File) =>
        Promise.resolve({ ...uploadedPartnerFileFixture, storedFileId: `f-${name}` }),
      ),
      ask: vi.fn(async () => Promise.resolve('skip' as const)),
      attach: vi.fn(async ({ file }: TChosenPartnerFile) => {
        told.push(`attach ${file.name}`);
        return Promise.resolve();
      }),
      mayGoOn: () => true,
    },
  };
};

describe('sendPartnerFiles', () => {
  it('sends one file after the other, in the order chosen', async () => {
    const { told, steps } = makeSteps();
    const files = [chosen('a'), chosen('b')];

    const sent = await sendPartnerFiles(files, steps);

    expect(told).toEqual(['start a', 'attach a', 'start b', 'attach b']);
    expect(steps.attach).toHaveBeenLastCalledWith(files[1], {
      storedFileId: 'f-b',
      existingFileId: null,
    });
    expect(sent).toEqual({
      attached: files.map(({ file }) => file),
      skipped: [],
      failures: new Map(),
      refusal: null,
    });
    expect(steps.ask).not.toHaveBeenCalled();
  });

  it('leaves out a copy the user skips, and nothing else', async () => {
    const { steps } = makeSteps();
    const [copy, other] = [chosen('copy'), chosen('other')];
    steps.upload.mockResolvedValueOnce(duplicatePartnerFileFixture);

    const sent = await sendPartnerFiles([copy, other], steps);

    expect(steps.ask).toHaveBeenCalledWith(duplicatePartnerFileFixture.duplicateOf);
    expect([sent.skipped, sent.attached]).toEqual([[copy.file], [other.file]]);
  });

  it.each([
    [EApiErrorCode.PartnerFileAlreadyAttached, 1, false],
    [EApiErrorCode.PartnerMerged, 0, true],
  ])('after %s attaches %i more', async (code, attachedAfter, isStopped) => {
    const { steps } = makeSteps();
    const [first, second] = [chosen('first'), chosen('second')];
    const error = refused(code);
    steps.attach.mockRejectedValueOnce(error);

    const sent = await sendPartnerFiles([first, second], steps);

    expect(sent.attached).toHaveLength(attachedAfter);
    expect(sent.refusal).toBe(isStopped ? error : null);
    expect(sent.failures.get(first.file)).toBe(isStopped ? undefined : error);
  });

  it('sends no more once the tab is open for someone else', async () => {
    const { told, steps } = makeSteps();

    await sendPartnerFiles([chosen('a'), chosen('b')], {
      ...steps,
      mayGoOn: () => told.length === 0,
    });

    expect(told).toEqual(['start a', 'attach a']);
  });
});
