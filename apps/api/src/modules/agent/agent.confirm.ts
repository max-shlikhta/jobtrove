import { sign } from '../../shared/security/secret-box.js';

// An agent deletes nothing on its own: the first call only says what would go and gives a code;
// the second call, with that code, deletes. The code is signed for this person, this kind of
// record and this record, and lasts a few minutes, so the person has to be asked in between.
const TTL_MS = 10 * 60 * 1000;

const signature = (userId: string, target: string, expires: number) => {
  const payload = `delete|${userId}|${target}|${String(expires)}`;
  return sign(payload).slice(payload.length + 1);
};

export const confirmationCode = (userId: string, target: string, now = Date.now()) => {
  const expires = now + TTL_MS;
  return `${String(expires)}.${signature(userId, target, expires)}`;
};

export const isConfirmed = (userId: string, target: string, code: string, now = Date.now()) => {
  const [expiresText, given] = code.split('.', 2);
  const expires = Number(expiresText);
  return (
    Number.isSafeInteger(expires) &&
    expires > now &&
    given !== undefined &&
    given === signature(userId, target, expires)
  );
};
