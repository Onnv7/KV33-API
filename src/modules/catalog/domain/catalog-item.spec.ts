import { normalizeCatalogName } from './catalog-item';

describe('normalizeCatalogName', () => {
  it.each([
    ['  Kiểm   tra  chuyên đề ', 'Kiểm tra chuyên đề'],
    ['x'.repeat(150), 'x'.repeat(150)],
    ['x'.repeat(151), null],
    ['   ', null],
  ])('normalizes %j', (value, expected) => {
    expect(normalizeCatalogName(value)).toBe(expected);
  });
});
