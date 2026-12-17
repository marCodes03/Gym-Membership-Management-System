/**
 * Zero-Dependency ISO/IEC 18004 QR Code Matrix Generator (Byte Mode, Error Correction Level M).
 * Supports payloads up to 106 UTF-8 bytes (Versions 1–6) — covers MEM-YYYY-XXXX, qr_token & venue_qr_token.
 * Shared identically between frontend/ (Web) and mobile/ (Ionic React).
 */

const VERSION_SPECS = [
  null,
  { size: 21, dataCodewords: 16, ecCodewords: 10, blocks: 1, align: [] },
  { size: 25, dataCodewords: 28, ecCodewords: 16, blocks: 1, align: [6, 18] },
  { size: 29, dataCodewords: 44, ecCodewords: 26, blocks: 1, align: [6, 22] },
  { size: 33, dataCodewords: 64, ecCodewords: 18, blocks: 2, align: [6, 26] },
  { size: 37, dataCodewords: 86, ecCodewords: 24, blocks: 2, align: [6, 30] },
  { size: 41, dataCodewords: 108, ecCodewords: 16, blocks: 4, align: [6, 34] },
];

// GF(256) with primitive polynomial 0x11D
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, ecLen) {
  const gen = rsGeneratorPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1];
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeDataBytes(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let version = 1;
  for (let v = 1; v < VERSION_SPECS.length; v++) {
    // 4-bit mode + 8-bit length + 8*N bits + 4-bit terminator
    const capacityBytes = VERSION_SPECS[v].dataCodewords - 2;
    if (bytes.length <= capacityBytes) {
      version = v;
      break;
    }
    if (v === VERSION_SPECS.length - 1) version = v;
  }

  const spec = VERSION_SPECS[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode indicator (0100) + 8-bit length
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    codewords.push(byte);
  }

  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < spec.dataCodewords) {
    codewords.push(pads[padIdx % 2]);
    padIdx++;
  }

  // Split into RS blocks & interleave
  const blockDataLen = Math.floor(spec.dataCodewords / spec.blocks);
  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks; b++) {
    const slice = codewords.slice(offset, offset + blockDataLen);
    offset += blockDataLen;
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, spec.ecCodewords));
  }

  const finalCodewords = [];
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCodewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecCodewords; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCodewords.push(eccBlocks[b][i]);
  }

  return { version, spec, finalCodewords };
}

function buildFormatBits(mask) {
  // EC Level M = 00, 3-bit mask -> 5-bit data
  const data = (0b00 << 3) | mask;
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

export function generateQrMatrix(text) {
  const payload = String(text || 'MAD-MAX-GYM');
  const { spec, finalCodewords } = encodeDataBytes(payload);
  const size = spec.size;

  const matrix = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunction = Array.from({ length: size }, () => new Uint8Array(size));

  const setFn = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = val ? 1 : 0;
      isFunction[r][c] = 1;
    }
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFn(r, c, inOuter && (onBorder || inCenter));
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  if (spec.align.length >= 2) {
    for (const rCenter of spec.align) {
      for (const cCenter of spec.align) {
        const overlapsFinder =
          (rCenter === 6 && cCenter === 6) ||
          (rCenter === 6 && cCenter === size - 7) ||
          (rCenter === size - 7 && cCenter === 6);
        if (overlapsFinder) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFn(rCenter + dr, cCenter + dc, dark);
          }
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format info areas
  setFn(size - 8, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (!isFunction[8][i]) isFunction[8][i] = 1;
    if (!isFunction[i][8]) isFunction[i][8] = 1;
  }
  for (let i = size - 8; i < size; i++) {
    isFunction[8][i] = 1;
    isFunction[i][8] = 1;
  }

  // Place data bits in zigzag columns
  const allBits = [];
  for (const cw of finalCodewords) {
    for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (isFunction[r][c]) continue;
        const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
        // Apply mask pattern 0: (r + c) % 2 === 0
        matrix[r][c] = (r + c) % 2 === 0 ? bit ^ 1 : bit;
      }
    }
    upward = !upward;
  }

  // Write format information for mask 0
  const fmt = buildFormatBits(0);
  for (let i = 0; i < 6; i++) matrix[8][i] = (fmt >> (14 - i)) & 1;
  matrix[8][7] = (fmt >> 8) & 1;
  matrix[8][8] = (fmt >> 7) & 1;
  matrix[7][8] = (fmt >> 6) & 1;
  for (let i = 0; i < 6; i++) matrix[5 - i][8] = (fmt >> (5 - i)) & 1;

  for (let i = 0; i < 8; i++) matrix[8][size - 1 - i] = (fmt >> i) & 1;
  for (let i = 0; i < 7; i++) matrix[size - 7 + i][8] = (fmt >> (14 - i)) & 1;

  return matrix;
}
