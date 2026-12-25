import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readNewSeedRows, readOldSeedRows } from './seed-files';

describe('the seed files a step reads', () => {
  it('reads the file the migrations loaded, and the one of 23/12/2026', () => {
    expect(readOldSeedRows('nap-san-tai-khoan-tt99.csv')).toHaveLength(196);
    expect(readNewSeedRows('nap-san-tai-khoan-tt99.csv')).toHaveLength(198);
    expect(readNewSeedRows('nap-san-tai-khoan-tt99.csv')[0]).toHaveLength(20);
    expect(readNewSeedRows('nap-san-dong-gan-chi-tieu.csv')).toHaveLength(165);
    expect(readNewSeedRows('nap-san-nghiep-vu-mau.csv')).toHaveLength(88);
    expect(readNewSeedRows('nap-san-mau-bao-cao.csv')).toHaveLength(175);
  });

  it('R11 names the file that is not there', () => {
    expect(() => readNewSeedRows('nap-san-khong-co.csv')).toThrow(
      'Thiếu tệp nạp sẵn prisma/seed-data/2026-12-23/nap-san-khong-co.csv',
    );
  });

  // The merged migrations were generated from these: a change here would no longer match them.
  it.each([
    [
      'nap-san-tai-khoan-tt99.csv',
      '0e88a4ada0cd81e7d410aec18c839be2baeaa4d2ac9716e0470e6ca578718396',
    ],
    [
      'nap-san-dong-gan-chi-tieu.csv',
      '4fe75ca3f844e5c064492f3c5aba8996737c8aebce76814aece02447321d5d27',
    ],
    ['nap-san-mau-bao-cao.csv', '5241818b8b31bf287d6a80deb1249aff528457b72f0523aa0720e9b431bd1015'],
    [
      'nap-san-nghiep-vu-mau.csv',
      '76d756eed231fbb769ef24be9c8519b9841e27ae2f38b95913e7742c66835bb2',
    ],
    [
      'nap-san-anh-xa-luu-chuyen-tien.csv',
      '298686ae62469a7ae6ae9c5c40891f7ddcb83c0632855de6d2d1cea57cf34954',
    ],
    [
      'nap-san-tai-khoan-misa.csv',
      '036a0f0e14caf1dd82d4657cc6bc00d1588bcefd7961b05c8b93c4f37b7de064',
    ],
  ])('E46 keeps %s as the migrations read it', (name, hash) => {
    const file = readFileSync(path.join(__dirname, '../../../prisma/seed-data', name));

    expect(createHash('sha256').update(file).digest('hex')).toBe(hash);
  });
});
