import {
  detectPlanMime,
  planCaption,
  validatePlanImage,
  validatePlanOrder,
} from './facility-plan';

const jpeg = Buffer.from([0xff, 0xd8, 0xff]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const webp = Buffer.from('RIFF\x00\x00\x00\x00WEBP', 'latin1');

describe('facility plan validation', () => {
  it.each([
    [jpeg, 'image/jpeg'],
    [png, 'image/png'],
    [webp, 'image/webp'],
    [Buffer.from('<svg>'), undefined],
    [Buffer.from('RIFF1234WAVE'), undefined],
  ])('detects the image type from bytes', (bytes, mime) => {
    expect(detectPlanMime(bytes)).toBe(mime);
  });

  it.each([
    ['image', 2 * 1024 * 1024],
    ['thumb', 300 * 1024],
  ] as const)('enforces the inclusive byte limit for %s', (kind, max) => {
    const bytes = Buffer.alloc(max + 1);
    jpeg.copy(bytes);
    expect(validatePlanImage(bytes.subarray(0, max), kind)).toBe('image/jpeg');
    expect(() => validatePlanImage(bytes, kind)).toThrow();
    expect(() => validatePlanImage(Buffer.from('text'), kind)).toThrow();
    expect(() => validatePlanImage(undefined, kind)).toThrow();
  });

  it('allows no caption and counts Unicode characters', () => {
    expect(planCaption(null)).toBeNull();
    expect(planCaption('')).toBeNull();
    expect(planCaption('🙂'.repeat(100))).toBe('🙂'.repeat(100));
    expect(() => planCaption('🙂'.repeat(101))).toThrow();
    expect(() => planCaption(['Chú thích'])).toThrow();
  });

  it('requires an exact permutation of the facility image ids', () => {
    expect(() => validatePlanOrder(['b', 'a'], ['a', 'b'])).not.toThrow();
    expect(() => validatePlanOrder([], [])).not.toThrow();
    for (const ids of [['a'], ['a', 'a'], ['a', 'other'], ['a', 'b', 'c']]) {
      expect(() => validatePlanOrder(ids, ['a', 'b'])).toThrow();
    }
  });
});
