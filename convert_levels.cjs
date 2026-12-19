const fs = require('fs');
const path = require('path');

const SRC = 'C:/Program Files (x86)/Bullfrog/Populous/levels';
const OUT = 'src/game/classicLevelData.ts';
const LEVELS = 25;

function convert(datPath) {
  const b = fs.readFileSync(datPath);
  // Land heights: 0x0 - 0x7FFF = 16384 signed WORDs = 128x128
  const src = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 0x8000));
  const out = new Uint16Array(256 * 256);
  let maxWord = 0;

  const sample = (fx, fz) => {
    const x0 = Math.max(0, Math.min(127, Math.floor(fx)));
    const z0 = Math.max(0, Math.min(127, Math.floor(fz)));
    const x1 = Math.min(127, x0 + 1);
    const z1 = Math.min(127, z0 + 1);
    const tx = Math.max(0, Math.min(1, fx - x0));
    const tz = Math.max(0, Math.min(1, fz - z0));
    const sx = tx * tx * (3 - 2 * tx);
    const sz = tz * tz * (3 - 2 * tz);
    const h00 = src[z0 * 128 + x0];
    const h10 = src[z0 * 128 + x1];
    const h01 = src[z1 * 128 + x0];
    const h11 = src[z1 * 128 + x1];
    const top = h00 + (h10 - h00) * sx;
    const bot = h01 + (h11 - h01) * sx;
    return top + (bot - top) * sz;
  };

  for (let gz = 0; gz < 256; gz++) {
    for (let gx = 0; gx < 256; gx++) {
      // map 256 grid onto 128 source grid
      const fx = ((gx + 0.5) * 128) / 256 - 0.5;
      const fz = ((gz + 0.5) * 128) / 256 - 0.5;
      const h = sample(fx, fz);
      const word = Math.max(20, Math.min(620, Math.round(20 + h * 0.55)));
      out[gz * 256 + gx] = word;
      if (word > maxWord) maxWord = word;
    }
  }

  const buf = Buffer.alloc(131072);
  for (let i = 0; i < out.length; i++) buf.writeUInt16LE(out[i], i * 2);
  return buf.toString('base64');
}

const parts = [];
for (let i = 0; i < LEVELS; i++) {
  const n = 2001 + i;
  const p = path.join(SRC, `levl${n}.dat`);
  if (!fs.existsSync(p)) {
    console.log('missing', p);
    parts.push('null');
    continue;
  }
  parts.push(JSON.stringify(convert(p)));
  console.log('converted levl' + n);
}

const ts = `// AUTO-GENERATED from original Populous levl2001-levl2025.dat level files.
// Each entry is a base64-encoded 131,072-byte buffer: 65,536 little-endian
// WORD height values (256x256) already scaled into Reincarnated world units.
export const CLASSIC_LEVEL_B64: readonly (string | null)[] = [
${parts.join(',\n')}
];
`;
fs.writeFileSync(OUT, ts);
console.log('wrote', OUT, (ts.length / 1024 / 1024).toFixed(2) + 'MB');
