import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// Time-based one-time codes (RFC 6238) as authenticator apps make them: SHA-1, six digits, a new
// code every 30 seconds.
const STEP_SECONDS = 30;
const DIGITS = 6;
// The code before and after the current one count too, for a phone clock a little off.
const DRIFT_STEPS = 1;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const base32Encode = (bytes: Uint8Array) => {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;

    while (bits >= 5) {
      output += ALPHABET[(value >>> (bits - 5)) & 31] ?? '';
      bits -= 5;
    }
  }

  return bits > 0 ? output + (ALPHABET[(value << (5 - bits)) & 31] ?? '') : output;
};

export const base32Decode = (text: string) => {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of text.replace(/[\s=]/g, '').toUpperCase()) {
    const index = ALPHABET.indexOf(char);

    if (index < 0) {
      throw new Error('Not base32');
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
};

export const newTotpSecret = () => base32Encode(randomBytes(20));

export const currentStep = (now = Date.now()) => Math.floor(now / 1000 / STEP_SECONDS);

export const totpAt = (secret: string, step: number) => {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = (digest[digest.length - 1] ?? 0) & 15;
  const number = digest.readUInt32BE(offset) & 0x7fffffff;
  return String(number % 10 ** DIGITS).padStart(DIGITS, '0');
};

// The step a code belongs to, or null. A step already used (`after`) does not count again, so a
// code seen over someone's shoulder cannot be used a second time.
export const verifyTotp = (
  secret: string,
  code: string,
  after: number | null,
  now = Date.now(),
) => {
  const step = currentStep(now);

  for (let at = step - DRIFT_STEPS; at <= step + DRIFT_STEPS; at += 1) {
    const expected = Buffer.from(totpAt(secret, at));
    const given = Buffer.from(code);

    if (
      (after === null || at > after) &&
      expected.length === given.length &&
      timingSafeEqual(expected, given)
    ) {
      return at;
    }
  }

  return null;
};

export const otpauthUrl = (secret: string, account: string) =>
  `otpauth://totp/${encodeURIComponent(`Jobtrove:${account}`)}?secret=${secret}&issuer=Jobtrove&algorithm=SHA1&digits=${String(DIGITS)}&period=${String(STEP_SECONDS)}`;
