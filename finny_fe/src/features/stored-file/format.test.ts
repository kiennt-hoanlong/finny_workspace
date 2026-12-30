import { toFileSize } from './format';

describe('toFileSize', () => {
  it('reads megabytes with one decimal, and kilobytes whole, never none', () => {
    expect(toFileSize(1_258_291)).toEqual({ size: '1,2', unit: 'mb' });
    expect(toFileSize(482_133)).toEqual({ size: '471', unit: 'kb' });
    expect(toFileSize(12)).toEqual({ size: '1', unit: 'kb' });
  });
});
