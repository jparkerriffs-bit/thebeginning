const fs = require('fs');
const path = require('path');

const SRC = process.env.LEVEL_SRC || 'C:/Program Files (x86)/Bullfrog/Populous/levels';
const OUT = process.env.LEVEL_OUT || 'src/game/classicLevelData.ts';
const LEVELS = parseInt(process.env.LEVEL_COUNT || '25', 10);
const FIRST = parseInt(process.env.LEVEL_FIRST || '2001', 10);
const EXPORT_NAME = process.env.LEVEL_EXPORT || 'CLASSIC_LEVEL_B64';
if (!Number.isInteger(LEVELS) || LEVELS < 1 || !Number.isInteger(FIRST) || FIRST < 0) {
  throw new Error(`Invalid LEVEL_COUNT (${process.env.LEVEL_COUNT}) or LEVEL_FIRST (${process.env.LEVEL_FIRST})`);
}
// Cyclic rolls (in 128-cell units) chosen so the map seam falls in ocean.
// Original maps wrap at their edges; the sphere projection is a disk, so
// edge-adjacent land would land on opposite sides of the dome. Rolling the
// source grid moves the unavoidable cut to the lowest-land column/row pair.
const ROLLS = JSON.parse(fs.readFileSync(process.env.LEVEL_ROLLS || path.join(__dirname, 'classic_rolls.json'), 'utf8'));
// Fine sub-cell offsets (in 128-source-cell units) translating each map's
// land centroid onto the dome center without rotating it. Computed by
// compute_fine_offsets.cjs; entity shifts live in the same json's `world` key.
const FINE_DATA = JSON.parse(
  fs.readFileSync(process.env.LEVEL_FINE || path.join(__dirname, 'classic_fine_offsets.json'), 'utf8')
);
const FINE_OFF = FINE_DATA.fine;
// Per-level zoom-out factor (<=1) for full-world maps, computed by
// compute_fine_offsets.cjs so land keeps a water margin at the dome rim.
const FINE_ZOOM = FINE_DATA.zoom || {};

// Inset margin (in 256-grid cells) so land never touches the world edge.
// Multiplayer maps keep a water border; the spherical projection pinches
// anything at the border, which cut off land on edge-to-edge conversions.
// Keep in sync with extract_level_entities.cjs
const CLASSIC_MAP_INSET = 24;
const ACTIVE_SPAN = 256 - CLASSIC_MAP_INSET * 2; // 208

function convert(datPath, roll, fine, zoom) {
  // zoom < 1 shrinks the active span (still centered on the grid) so
  // full-world maps keep a water margin instead of reaching the pinch zone.
  const span = ACTIVE_SPAN * (zoom || 1);
  const gx0 = 128 - span / 2; // == CLASSIC_MAP_INSET when zoom = 1
  const b = fs.readFileSync(datPath);
  if (b.length < 0x8000) {
    throw new Error(`Truncated level file (${b.length} bytes): ${datPath}`);
  }
  // Land heights: 0x0 - 0x7FFF = 16384 signed WORDs = 128x128
  const raw = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 0x8000));
  // Roll the source cyclically: rsrc[z][x] = raw[(z+rz)%128][(x+rx)%128]
  const src = new Int16Array(128 * 128);
  for (let z = 0; z < 128; z++) {
    for (let x = 0; x < 128; x++) {
      src[z * 128 + x] = raw[(((z + roll.z) % 128 + 128) % 128) * 128 + (((x + roll.x) % 128 + 128) % 128)];
    }
  }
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
      let word = 80; // seabed outside the map / in the water margin
      // Map the (possibly zoomed) active span onto the 128x128 source grid.
      // Samples landing outside the source become water instead of stretching
      // the edge texel, which would otherwise paint land into the margin.
      const fx = ((gx - gx0 + 0.5) / span) * 128 - 0.5 + (fine ? fine.x : 0);
      const fz = ((gz - gx0 + 0.5) / span) * 128 - 0.5 + (fine ? fine.z : 0);
      if (fx > -0.6 && fx < 127.6 && fz > -0.6 && fz < 127.6) {
        const h = sample(fx, fz);
        // Original: 0 = sea level, >0 = land height (max ~1408).
        // Water cells get a fixed seabed depth below our sea level (120);
        // land maps linearly: h=0 -> 120 (waterline), h=1000 -> 620 (peak).
        word = h <= 0 ? 80 : Math.min(620, Math.round(120 + h * 0.5));
      }
      const idx = gz * 256 + gx;
      out[idx] = word;
      if (word > maxWord) maxWord = word;
    }
  }

  const buf = Buffer.alloc(131072);
  for (let i = 0; i < out.length; i++) buf.writeUInt16LE(out[i], i * 2);
  return buf.toString('base64');
}

const parts = [];
for (let i = 0; i < LEVELS; i++) {
  const n = FIRST + i;
  const p = path.join(SRC, `levl${n}.dat`);
  if (!fs.existsSync(p)) {
    console.log('missing', p);
    parts.push('null');
    continue;
  }
  const roll = ROLLS[String(i + 1)] || { x: 0, z: 0 };
  parts.push(JSON.stringify(convert(p, roll, FINE_OFF[i + 1], FINE_ZOOM[String(i + 1)])));
  console.log('converted levl' + n, 'roll', roll.x + ',' + roll.z);
}

const ts = `// AUTO-GENERATED from original Populous levl${FIRST}-levl${FIRST + LEVELS - 1}.dat level files.
// Each entry is a base64-encoded 131,072-byte buffer: 65,536 little-endian
// WORD height values (256x256) already scaled into Reincarnated world units.
export const ${EXPORT_NAME}: readonly (string | null)[] = [
${parts.join(',\n')}
];
`;
fs.writeFileSync(OUT, ts);
console.log('wrote', OUT, (ts.length / 1024 / 1024).toFixed(2) + 'MB');
