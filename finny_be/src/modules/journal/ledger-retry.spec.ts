import { EApiErrorCode } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { retryWhileBusy } from './ledger-retry';

const busy = new AppException(HttpStatus.CONFLICT, EApiErrorCode.LedgerBusy, 'busy');

describe('retryWhileBusy', () => {
  it('runs the work again while another write holds the books', async () => {
    const work = jest.fn().mockRejectedValueOnce(busy).mockResolvedValueOnce('done');

    await expect(retryWhileBusy(work, { pauseMs: 1 })).resolves.toBe('done');
    expect(work).toHaveBeenCalledTimes(2);
  });

  it('gives up once its patience is over', async () => {
    const work = jest.fn().mockRejectedValue(busy);

    await expect(retryWhileBusy(work, { patienceMs: 0, pauseMs: 1 })).rejects.toBe(busy);
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('passes any other error on at once', async () => {
    const error = new Error('broken');
    const work = jest.fn().mockRejectedValue(error);

    await expect(retryWhileBusy(work, { pauseMs: 1 })).rejects.toBe(error);
    expect(work).toHaveBeenCalledTimes(1);
  });
});
