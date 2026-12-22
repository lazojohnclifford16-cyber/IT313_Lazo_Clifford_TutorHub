import { base64ToUint8Array } from '../base64';

describe('base64ToUint8Array', () => {
  it('decodes plain base64 text', () => {
    // "Hello" in base64 is "SGVsbG8=".
    expect(Array.from(base64ToUint8Array('SGVsbG8='))).toEqual([72, 101, 108, 108, 111]);
  });

  it('decodes base64 data URLs', () => {
    expect(Array.from(base64ToUint8Array('data:image/jpeg;base64,SGVsbG8='))).toEqual([
      72, 101, 108, 108, 111,
    ]);
  });

  it('returns an empty array for an empty string', () => {
    expect(base64ToUint8Array('').length).toBe(0);
  });
});
