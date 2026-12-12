import { clampSiblingBucketLimit } from './utils';

describe('clampSiblingBucketLimit', () => {
  it('defaults to 500 when unset or invalid', () => {
    expect(clampSiblingBucketLimit(undefined)).toBe(500);
    expect(clampSiblingBucketLimit('')).toBe(500);
    expect(clampSiblingBucketLimit('abc')).toBe(500);
    expect(clampSiblingBucketLimit('0')).toBe(500);
    expect(clampSiblingBucketLimit('-5')).toBe(500);
  });

  it('rejects partial numeric strings for parity with the backend strconv.Atoi', () => {
    expect(clampSiblingBucketLimit('500abc')).toBe(500);
    expect(clampSiblingBucketLimit('1e3')).toBe(500);
    expect(clampSiblingBucketLimit('50.5')).toBe(500);
  });

  it('passes through valid values and clamps to the maximum', () => {
    expect(clampSiblingBucketLimit('50')).toBe(50);
    expect(clampSiblingBucketLimit('65535')).toBe(65535);
    expect(clampSiblingBucketLimit('999999')).toBe(65535);
  });
});
