import { EEntryImportStatus } from '@finny/shared';
import { findEntryImportStatus } from './entry-import-status.rules';

const statusOf = (entryCount: number, draftCount: number, cancelledAt: Date | null = null) =>
  findEntryImportStatus({ entryCount, draftCount, cancelledAt });

describe('entry import: the status its entries give it', () => {
  it('is a draft until one of its entries has a number', () => {
    expect(statusOf(2, 2)).toBe(EEntryImportStatus.Draft);
  });

  it('stays a draft with no entry left, or none ever made', () => {
    expect(statusOf(0, 0)).toBe(EEntryImportStatus.Draft);
  });

  it('is posted in part while a draft is left, and posted once none is', () => {
    expect(statusOf(3, 1)).toBe(EEntryImportStatus.PartlyPosted);
    expect(statusOf(3, 0)).toBe(EEntryImportStatus.Posted);
  });

  it('is cancelled by "Hủy lần nhập" alone', () => {
    expect(statusOf(2, 0, new Date('2027-01-12T03:05:00Z'))).toBe(EEntryImportStatus.Cancelled);
  });
});
