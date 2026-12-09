import type { QrBlocks, QrMatrix } from './qr.types';

// A small QR encoder for the two-factor setup link: byte mode, error correction level M,
// versions 1 to 10 (up to 213 bytes), following ISO/IEC 18004.

// Error correction codewords per block and block count at level M, by version.
const LEVEL_M: QrBlocks[] = [
  { ecc: 10, blocks: 1 },
  { ecc: 16, blocks: 1 },
  { ecc: 26, blocks: 1 },
  { ecc: 18, blocks: 2 },
  { ecc: 24, blocks: 2 },
  { ecc: 16, blocks: 4 },
  { ecc: 18, blocks: 4 },
  { ecc: 22, blocks: 4 },
  { ecc: 22, blocks: 5 },
  { ecc: 26, blocks: 5 },
];

// An item that the encoder's own arithmetic guarantees is there.
const at = <T>(list: T[], index: number): T => {
  const item = list[index];

  if (item === undefined) {
    throw new Error(`QR encoder read past the end at ${String(index)}`);
  }

  return item;
};

// Level M is 00 in the format information.
const LEVEL_M_BITS = 0;

const rawModules = (version: number) => {
  let result = (16 * version + 128) * version + 64;

  if (version >= 2) {
    const align = Math.floor(version / 7) + 2;
    result -= (25 * align - 10) * align - 55;

    if (version >= 7) {
      result -= 36;
    }
  }

  return result;
};

const dataCodewords = (version: number) => {
  const { ecc, blocks } = at(LEVEL_M, version - 1);
  return Math.floor(rawModules(version) / 8) - ecc * blocks;
};

const gfMultiply = (x: number, y: number) => {
  let z = 0;

  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }

  return z & 0xff;
};

const divisor = (degree: number) => {
  const result = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;

  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMultiply(at(result, j), root);

      if (j + 1 < degree) {
        result[j] = at(result, j) ^ at(result, j + 1);
      }
    }

    root = gfMultiply(root, 0x02);
  }

  return result;
};

const remainder = (data: number[], by: number[]) => {
  const result = new Array<number>(by.length).fill(0);

  for (const byte of data) {
    const factor = byte ^ (result.shift() ?? 0);
    result.push(0);
    by.forEach((coefficient, i) => {
      result[i] = at(result, i) ^ gfMultiply(coefficient, factor);
    });
  }

  return result;
};

// The data codewords split into blocks, each with its error correction, interleaved.
const withErrorCorrection = (data: number[], version: number) => {
  const { ecc, blocks } = at(LEVEL_M, version - 1);
  const raw = Math.floor(rawModules(version) / 8);
  const shortBlocks = blocks - (raw % blocks);
  const shortLength = Math.floor(raw / blocks);
  const by = divisor(ecc);
  const split: number[][] = [];
  let offset = 0;

  for (let i = 0; i < blocks; i++) {
    const length = shortLength - ecc + (i < shortBlocks ? 0 : 1);
    const block = data.slice(offset, offset + length);
    offset += length;
    const check = remainder(block, by);

    if (i < shortBlocks) {
      block.push(0);
    }

    split.push(block.concat(check));
  }

  const result: number[] = [];

  for (let i = 0; i < at(split, 0).length; i++) {
    split.forEach((block, j) => {
      // The padding byte of a short block is not sent.
      if (i !== shortLength - ecc || j >= shortBlocks) {
        result.push(at(block, i));
      }
    });
  }

  return result;
};

const alignmentPositions = (version: number) => {
  if (version === 1) {
    return [];
  }

  const count = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
  const result = [6];

  for (let position = version * 4 + 10; result.length < count; position -= step) {
    result.splice(1, 0, position);
  }

  return result;
};

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const build = (codewords: number[], version: number, mask: number) => {
  const size = version * 4 + 17;
  const modules: QrMatrix = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const fixed: QrMatrix = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

  const set = (x: number, y: number, dark: boolean) => {
    at(modules, y)[x] = dark;
    at(fixed, y)[x] = true;
  };

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        const distance = Math.max(Math.abs(dx), Math.abs(dy));

        if (x >= 0 && x < size && y >= 0 && y < size) {
          set(x, y, distance !== 2 && distance !== 4);
        }
      }
    }
  };

  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);

  const aligns = alignmentPositions(version);
  aligns.forEach((ay, i) => {
    aligns.forEach((ax, j) => {
      const corner =
        (i === 0 && j === 0) ||
        (i === 0 && j === aligns.length - 1) ||
        (i === aligns.length - 1 && j === 0);

      if (!corner) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
          }
        }
      }
    });
  });

  // Format information: level and mask, BCH-protected, in two copies.
  const formatData = (LEVEL_M_BITS << 3) | mask;
  let rem = formatData;

  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }

  const format = ((formatData << 10) | rem) ^ 0x5412;
  const bit = (value: number, i: number) => ((value >>> i) & 1) !== 0;

  for (let i = 0; i <= 5; i++) {
    set(8, i, bit(format, i));
  }

  set(8, 7, bit(format, 6));
  set(8, 8, bit(format, 7));
  set(7, 8, bit(format, 8));

  for (let i = 9; i < 15; i++) {
    set(14 - i, 8, bit(format, i));
  }

  for (let i = 0; i < 8; i++) {
    set(size - 1 - i, 8, bit(format, i));
  }

  for (let i = 8; i < 15; i++) {
    set(8, size - 15 + i, bit(format, i));
  }

  set(8, size - 8, true);

  if (version >= 7) {
    let versionRem = version;

    for (let i = 0; i < 12; i++) {
      versionRem = (versionRem << 1) ^ ((versionRem >>> 11) * 0x1f25);
    }

    const versionBits = (version << 12) | versionRem;

    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, bit(versionBits, i));
      set(b, a, bit(versionBits, i));
    }
  }

  // The codewords in the zigzag, two columns at a time from the bottom right, then masked.
  let index = 0;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right = 5;
    }

    for (let vertical = 0; vertical < size; vertical++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vertical : vertical;

        if (!at(at(fixed, y), x) && index < codewords.length * 8) {
          at(modules, y)[x] = bit(at(codewords, index >>> 3), 7 - (index & 7));
          index++;
        }
      }
    }
  }

  const flip = at(MASKS, mask);

  for (let y = 0; y < size; y++) {
    const row = at(modules, y);

    for (let x = 0; x < size; x++) {
      if (!at(at(fixed, y), x) && flip(x, y)) {
        row[x] = !at(row, x);
      }
    }
  }

  return modules;
};

// The standard's penalty score; the mask with the lowest one is used.
const penalty = (modules: QrMatrix) => {
  const size = modules.length;
  let score = 0;
  const cell = (x: number, y: number) => at(at(modules, y), x);
  const lines = (read: (a: number, b: number) => boolean) => {
    for (let a = 0; a < size; a++) {
      let run = 1;
      const line: boolean[] = [];

      for (let b = 0; b < size; b++) {
        line.push(read(a, b));

        if (b > 0 && at(line, b) === at(line, b - 1)) {
          run++;
        } else {
          if (run >= 5) {
            score += run - 2;
          }

          run = 1;
        }
      }

      if (run >= 5) {
        score += run - 2;
      }

      const text = line.map((dark) => (dark ? '1' : '0')).join('');

      for (const pattern of ['10111010000', '00001011101']) {
        let from = text.indexOf(pattern);

        while (from !== -1) {
          score += 40;
          from = text.indexOf(pattern, from + 1);
        }
      }
    }
  };

  lines((a, b) => cell(b, a));
  lines((a, b) => cell(a, b));

  let dark = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (cell(x, y)) {
        dark++;
      }

      if (
        x < size - 1 &&
        y < size - 1 &&
        cell(x, y) === cell(x + 1, y) &&
        cell(x, y) === cell(x, y + 1) &&
        cell(x, y) === cell(x + 1, y + 1)
      ) {
        score += 3;
      }
    }
  }

  const total = size * size;
  score += Math.ceil(Math.abs(dark * 20 - total * 10) / total - 1) * 10;
  return score;
};

export const qrMatrix = (text: string): QrMatrix => {
  const bytes = Array.from(new TextEncoder().encode(text));
  const version =
    LEVEL_M.findIndex((_, i) => {
      const countBits = i + 1 <= 9 ? 8 : 16;
      return 4 + countBits + bytes.length * 8 <= dataCodewords(i + 1) * 8;
    }) + 1;

  if (version === 0) {
    throw new Error('Text is too long for a QR code');
  }

  const capacity = dataCodewords(version) * 8;
  const bits: number[] = [];
  const append = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) {
      bits.push((value >>> i) & 1);
    }
  };

  append(0b0100, 4);
  append(bytes.length, version <= 9 ? 8 : 16);
  bytes.forEach((byte) => {
    append(byte, 8);
  });
  append(0, Math.min(4, capacity - bits.length));
  append(0, (8 - (bits.length % 8)) % 8);

  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) {
    append(pad, 8);
  }

  const data: number[] = [];

  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((byte, b) => (byte << 1) | b, 0));
  }

  const codewords = withErrorCorrection(data, version);
  const candidates = MASKS.map((_, mask) => build(codewords, version, mask));
  const scores = candidates.map(penalty);
  return at(candidates, scores.indexOf(Math.min(...scores)));
};
