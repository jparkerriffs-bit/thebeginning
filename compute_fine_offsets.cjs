// Computes per-level fine offsets that translate each classic map's land
// centroid onto the dome center (world 0,-38) WITHOUT rotating it.
// fine.x/fine.z are in 128-source-cell units applied to the heightmap
// sampling; world.x/world.z are the identical shift applied to entities.
const fs = require('fs');
const path = require('path');

const SRC = process.env.LEVEL_SRC || 'C:/Program Files (x86)/Bullfrog/Populous/levels';
const ROLLS = JSON.parse(
  fs.readFileSync(process.env.LEVEL_ROLLS || path.join(__dirname, 'classic_rolls.json'), 'utf8')
);
const COUNT = parseInt(process.env.LEVEL_COUNT || '25', 10);
const FIRST = parseInt(process.env.LEVEL_FIRST || '2001', 10);
const OUT = process.env.FINE_OUT || path.join(__dirname, 'classic_fine_offsets.json');
if (!Number.isInteger(COUNT) || COUNT < 1 || !Number.isInteger(FIRST) || FIRST < 0) {
  throw new Error(`Invalid LEVEL_COUNT (${process.env.LEVEL_COUNT}) or LEVEL_FIRST (${process.env.LEVEL_FIRST})`);
}

const CELL_X = 342.6 / 255, HALF_X = 171.3;
const CELL_Z = 288.6 / 255, MIN_Z = -182.3;
const INSET = 24, ASPAN = 208;
// Full-world maps (land bbox spanning the whole 128 source) would put land
// cells inside the spherical pinch zone at the grid rim. Shrink the active
// span per level so the land bbox keeps at least SAFE_MARGIN water cells on
// every side. Zoom is uniform (no aspect distortion) and never exceeds 1.
const SAFE_MARGIN = 44;
const MAX_LAND_SPAN = 256 - 2 * SAFE_MARGIN; // 176 grid cells
const MIN_ZOOM = 0.7;

const fine = {}, fineW = {}, zooms = {};
for (let i = 0; i < COUNT; i++) {
  const n = FIRST + i;
  const key = String(i + 1);
  const datPath = path.join(SRC, `levl${n}.dat`);
  if (!fs.existsSync(datPath)) {
    console.log('missing', datPath);
    fine[key] = { x: 0, z: 0 };
    fineW[key] = { x: 0, z: 0 };
    zooms[key] = 1;
    continue;
  }
  const b = fs.readFileSync(datPath);
  if (b.length < 0x8000) {
    console.log('truncated', datPath, b.length);
    fine[key] = { x: 0, z: 0 };
    fineW[key] = { x: 0, z: 0 };
    zooms[key] = 1;
    continue;
  }
  const raw = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 0x8000));
  const r = ROLLS[key] || { x: 0, z: 0 };
  const at = (x, y) => raw[(((y + r.z) % 128 + 128) % 128) * 128 + (((x + r.x) % 128 + 128) % 128)];

  // Land centroid (h > 20 ~ word > 130) and full land bbox (h > 0 ~ word > 120)
  let sx = 0, sz = 0, cnt = 0;
  let cminx = 999, cmaxx = -1, cminy = 999, cmaxy = -1;
  let bminx = 999, bmaxx = -1, bminy = 999, bmaxy = -1;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const h = at(x, y);
    if (h > 20) {
      sx += x; sz += y; cnt++;
      if (x < cminx) cminx = x; if (x > cmaxx) cmaxx = x;
      if (y < cminy) cminy = y; if (y > cmaxy) cmaxy = y;
    }
    if (h > 0) {
      if (x < bminx) bminx = x; if (x > bmaxx) bmaxx = x;
      if (y < bminy) bminy = y; if (y > bmaxy) bmaxy = y;
    }
  }
  if (cnt === 0 || bmaxx < bminx || bmaxy < bminy) {
    fine[key] = { x: 0, z: 0 };
    fineW[key] = { x: 0, z: 0 };
    zooms[key] = 1;
    continue;
  }
  // Zoom out maps whose land bbox would otherwise reach the pinch zone.
  // landSpan is in 128-source cells; it maps to landSpan/128*ASPAN*zoom grid
  // cells, which must stay <= MAX_LAND_SPAN.
  const landSpan = Math.max(bmaxx - bminx + 1, bmaxy - bminy + 1);
  const zoom = Math.max(MIN_ZOOM, Math.min(1, (MAX_LAND_SPAN * 128) / (ASPAN * landSpan)));
  const SPAN = ASPAN * zoom;
  const GX0 = 128 - SPAN / 2; // == INSET when zoom = 1
  const SCL_X = (SPAN / 128) * CELL_X; // world units per rolled-128 x cell
  const SCL_Z = (SPAN / 128) * CELL_Z;
  // rolled col c -> 256-grid gx -> world x  (fine = 0)
  const colToWorldX = (c) => (GX0 + ((c + 0.5) / 128) * SPAN - 0.5) * CELL_X - HALF_X;
  const rowToWorldZ = (r) => (GX0 + ((r + 0.5) / 128) * SPAN - 0.5) * CELL_Z + MIN_Z;

  const mcx = sx / cnt, mcz = sz / cnt;
  const wcx = colToWorldX(mcx), wcz = rowToWorldZ(mcz);

  // Desired world shift: land centroid -> (0, -38)
  const wdx = -wcx, wdz = -38 - wcz;
  // Terrain achieves world shift = (-fine.x * SCL_X, -fine.z * SCL_Z)
  let fx = wdx / -SCL_X, fz = wdz / -SCL_Z;

  // Clamp so the visible sample window keeps ALL land (h>0) inside.
  // Output gx samples fx = base + fine.x over approx [-0.2, 127.2]; content at
  // rolled col c is visible iff c in [fine.x - 0.2, fine.x + 127.2].
  const clampFine = (f, lo, hi) => {
    // need [lo,hi] subset of [f-0.2, f+127.2]  =>  f <= lo+0.2 and f >= hi-127.2
    const fLo = hi - 127.2, fHi = lo + 0.2;
    return Math.max(fLo, Math.min(fHi, f));
  };
  fx = clampFine(fx, bminx, bmaxx);
  fz = clampFine(fz, bminy, bmaxy);

  fine[key] = { x: +fx.toFixed(2), z: +fz.toFixed(2) };
  zooms[key] = +zoom.toFixed(4);
  // Entities must shift by the ACHIEVED terrain shift (post-clamp), not the
  // desired one, or they desync from the heightmap.
  fineW[key] = { x: +(-fx * SCL_X).toFixed(2), z: +(-fz * SCL_Z).toFixed(2) };
  const visX0 = fx - 0.2, visX1 = fx + 127.2;
  const visZ0 = fz - 0.2, visZ1 = fz + 127.2;
  const ok = bminx >= visX0 - 0.5 && bmaxx <= visX1 + 0.5 && bminy >= visZ0 - 0.5 && bmaxy <= visZ1 + 0.5;
  console.log(`L${String(i + 1).padStart(2, '0')} zoom=${zoom.toFixed(2)} fine(${fx.toFixed(1)},${fz.toFixed(1)}) worldShift(${wdx.toFixed(1)},${wdz.toFixed(1)}) landBBox(${bminx}-${bmaxx},${bminy}-${bmaxy}) visWin(${visX0.toFixed(0)}-${visX1.toFixed(0)},${visZ0.toFixed(0)}-${visZ1.toFixed(0)}) ${ok ? 'OK' : 'CLIPPED'}`);
}
fs.writeFileSync(OUT, JSON.stringify({ fine, world: fineW, zoom: zooms }));
console.log('wrote', OUT);
