import { readFileName } from './http';

const respondWith = (disposition: string | null): Response =>
  new Response('file', { headers: disposition ? { 'content-disposition': disposition } : {} });

describe('readFileName', () => {
  it.each([
    ['attachment; filename="so-cai.xlsx"', 'so-cai.xlsx'],
    ['attachment; filename=so-cai.xlsx', 'so-cai.xlsx'],
    ['attachment; filename="so cai; 331.xlsx"', 'so cai; 331.xlsx'],
    [
      'attachment; filename="export.xlsx"; filename*=UTF-8\'\'S%E1%BB%95%20c%C3%A1i%20331.xlsx',
      'Sổ cái 331.xlsx',
    ],
    ['attachment; filename*=utf-8\'\'B%E1%BA%A3ng.xlsx; filename="bang.xlsx"', 'Bảng.xlsx'],
    // Not valid percent-encoding: the plain name is used.
    ['attachment; filename="plain.xlsx"; filename*=UTF-8\'\'%E0%A4%A', 'plain.xlsx'],
  ])('reads %s as %s', (disposition, fileName) => {
    expect(readFileName(respondWith(disposition))).toBe(fileName);
  });

  it.each([null, 'attachment', 'inline'])('finds no name in %s', (disposition) => {
    expect(readFileName(respondWith(disposition))).toBeNull();
  });
});
