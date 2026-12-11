import { ExecutionContext, StreamableFile } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from './response.interceptor';

const run = (result: unknown): Promise<unknown> =>
  firstValueFrom(
    new ResponseInterceptor().intercept({} as ExecutionContext, {
      handle: () => of(result),
    }),
  );

describe('ResponseInterceptor', () => {
  it('wraps data in the envelope of a success', async () => {
    await expect(run({ id: 1 })).resolves.toEqual({ success: true, data: { id: 1 } });
  });

  it('hands a file over as it is: the bytes are the answer (a bank document)', async () => {
    const file = new StreamableFile(Buffer.from('%PDF-1.7'));

    await expect(run(file)).resolves.toBe(file);
  });
});
