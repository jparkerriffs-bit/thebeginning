// Computes per-level cyclic rolls (in 128-cell units) so each classic map's
// wrap seam falls through ocean instead of slicing landmass. The sphere
// projection drapes the map as a flat disk; land touching the source edges
// would end up on opposite sides of the dome.
//
// Metrics are computed with 128-bit bitmasks so all 16,384 candidate rolls
// per level are evaluated in milliseconds:
//   cutX(rx)  = land pairs across the x-seam      (depends only on rx)
//   cutZ(rz)  = land pairs across the z-seam      (depends only on rz)
//   edge      = land cells in the outer ~12% rim  (rowBand(rz) + colBand(rx,rz))
// Score = cut*1e6 + edge*1e4 + rotationDistance*100  (seam > rim > orientation)
//
// Usage: node compute_rolls.cjs
// Env:   LEVEL_SRC    source dir (default: original Populous levels)
//        LEVEL_COUNT  number of levels (default 25)
//        LEVEL_FIRST  first levlNNNN number (default 2001)
//        ROLLS_OUT    output json path (default classic_rolls.json)
//        VERIFY=1     brute-force cross-check the bitmask metrics
const fs = require('fs');
const path = require('path');

const SRC = process.env.LEVEL_SRC || 'C:/Program Files (x86)/Bullfrog/Populous/levels';
const COUNT = parseInt(process.env.LEVEL_COUNT || '25', 10);
const FIRST = parseInt(process.env.LEVEL_FIRST || '2001', 10);
const OUT = process.env.ROLLS_OUT || path.join(__dirname, 'classic_rolls.json');
const VERIFY = process.env.VERIFY === '1';
if (!Number.isInteger(COUNT) || COUNT < 1 || !Number.isInteger(FIRST) || FIRST < 0) {
  throw new Error(`Invalid LEVEL_COUNT (${process.env.LEVEL_COUNT}) or LEVEL_FIRST (${process.env.LEVEL_FIRST})`);
}

const LAND_H = 64;    // h > 64 counts as land for seam metrics (beach noise ignored)
const EDGE_BAND = 15; // band thickness in cells (~12% of 128)
const N = 128;
const MASK128 = (1n << 128n) - 1n;

const popcount = (m) => {
  // SWAR popcount on two 64-bit halves
  let c = 0n;
  for (let half = 0n; half < 2n; half++) {
    let x = (m >> (half * 64n)) & 0xffffffffffffffffn;
    x = x - ((x >> 1n) & 0x5555555555555555n);
    x = (x & 0x3333333333333333n) + ((x >> 2n) & 0x3333333333333333n);
    x = (x + (x >> 4n)) & 0x0f0f0f0f0f0f0f0fn;
    c += ((x * 0x0101010101010101n) & 0xffffffffffffffffn) >> 56n;
  }
  return Number(c);
};

// rotate left by k within 128 bits: result bit i = m bit (i-k mod 128)
const rotl = (m, k) => {
  k %= N;
  if (k === 0) return m & MASK128;
  return ((m << BigInt(k)) | (m >> BigInt(N - k))) & MASK128;
};

// rotate right by k: result bit i = m bit (i+k mod 128)
const rotr = (m, k) => rotl(m, (N - (k % N)) % N);

const cyclicDist = (r) => Math.min(r, N - r);

function bruteForce(raw, rx, rz) {
  const at = (x, z) =>
    raw[(((z + rz) % N + N) % N) * N + (((x + rx) % N + N) % N)];
  let edge = 0, cut = 0;
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      if (at(x, z) <= LAND_H) continue;
      if (x < EDGE_BAND || x >= N - EDGE_BAND || z < EDGE_BAND || z >= N - EDGE_BAND) edge++;
      if (x === N - 1 && at(0, z) > LAND_H) cut++;
      if (z === N - 1 && at(x, 0) > LAND_H) cut++;
    }
  }
  return { edge, cut };
}

const rolls = {};
for (let i = 0; i < COUNT; i++) {
  const n = FIRST + i;
  const p = path.join(SRC, `levl${n}.dat`);
  if (!fs.existsSync(p)) {
    console.log('missing', p);
    rolls[String(i + 1)] = { x: 0, z: 0 };
    continue;
  }
  const b = fs.readFileSync(p);
  if (b.length < 0x8000) {
    console.log('truncated', p, b.length);
    rolls[String(i + 1)] = { x: 0, z: 0 };
    continue;
  }
  const raw = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 0x8000));

  // Bitmasks: rowMask[z] bit x = land at (x,z); colMask[x] bit z = land at (x,z)
  const rowMask = new Array(N).fill(0n);
  const colMask = new Array(N).fill(0n);
  for (let z = 0; z < N; z++) {
    for (let x = 0; x < N; x++) {
      if (raw[z * N + x] > LAND_H) {
        rowMask[z] |= 1n << BigInt(x);
        colMask[x] |= 1n << BigInt(z);
      }
    }
  }
  const rowTotal = rowMask.map(popcount);

  // x-band (left+right strips) and z-band (top+bottom strips) index lists
  const inBand = (v) => v < EDGE_BAND || v >= N - EDGE_BAND;
  const xbandIdx = [];
  for (let x = 0; x < N; x++) if (inBand(x)) xbandIdx.push(x);
  const zbandIdx = [];
  const zmidIdx = [];
  for (let z = 0; z < N; z++) (inBand(z) ? zbandIdx : zmidIdx).push(z);

  // rowBand(rz): land in rolled rows z in zband = raw rows (k+rz)%128 for k in zband
  const rowBand = new Array(N).fill(0);
  for (let rz = 0; rz < N; rz++) {
    let s = 0;
    for (const k of zbandIdx) s += rowTotal[(k + rz) % N];
    rowBand[rz] = s;
  }

  // cutX per rx, cutZ per rz (both seam-independent of the other axis)
  const cutX = new Array(N).fill(0);
  const cutZ = new Array(N).fill(0);
  for (let rx = 0; rx < N; rx++) {
    cutX[rx] = popcount(colMask[rx] & colMask[(rx + N - 1) % N]);
    cutZ[rx] = popcount(rowMask[rx] & rowMask[(rx + N - 1) % N]);
  }

  // xband mask rotated per rx: M(rx) = rotl(xbandMask, rx)
  let xbandMask = 0n;
  for (const x of xbandIdx) xbandMask |= 1n << BigInt(x);

  // colBand(rx,rz): for each rx precompute g[r] = popcount(rowMask[r] & M(rx)),
  // then colBand(rx,rz) = sum over zmid k of g[(k+rz)%128]
  const g = new Uint32Array(N);
  const best = { score: Infinity, rx: 0, rz: 0, edge: 0, cut: 0, rot: 0 };
  for (let rx = 0; rx < N; rx++) {
    const M = rotl(xbandMask, rx);
    for (let r = 0; r < N; r++) g[r] = popcount(rowMask[r] & M);
    for (let rz = 0; rz < N; rz++) {
      let colBand = 0;
      for (const k of zmidIdx) colBand += g[(k + rz) % N];
      const edge = rowBand[rz] + colBand;
      const cut = cutX[rx] + cutZ[rz];
      const rot = cyclicDist(rx) + cyclicDist(rz);
      const score = cut * 1000000 + edge * 10000 + rot * 100;
      if (score < best.score) {
        best.score = score; best.rx = rx; best.rz = rz;
        best.edge = edge; best.cut = cut; best.rot = rot;
      }
    }
  }

  if (VERIFY) {
    // Spot-check 40 random rolls against the brute-force implementation
    let bad = 0;
    for (let t = 0; t < 40; t++) {
      const rx = Math.floor(Math.random() * N);
      const rz = Math.floor(Math.random() * N);
      const bf = bruteForce(raw, rx, rz);
      const M = rotl(xbandMask, rx);
      let colBand = 0;
      for (const k of zmidIdx) {
        // rolled row z=k -> raw row (k+rz)%128 rotated by rx
        colBand += popcount(rotr(rowMask[(k + rz) % N], rx) & xbandMask);
      }
      const edge = rowBand[rz] + colBand;
      const cut = cutX[rx] + cutZ[rz];
      if (edge !== bf.edge || cut !== bf.cut) {
        bad++;
        if (bad <= 3) console.log(`  MISMATCH roll ${rx},${rz}: fast edge=${edge} cut=${cut} vs brute edge=${bf.edge} cut=${bf.cut}`);
      }
    }
    console.log(`levl${n}: verify ${bad === 0 ? 'OK' : bad + ' mismatches'}`);
  }

  rolls[String(i + 1)] = { x: best.rx, z: best.rz };
  console.log(`levl${n}: roll ${best.rx},${best.rz} cut=${best.cut} edge=${best.edge} rot=${best.rot}`);
}

fs.writeFileSync(OUT, JSON.stringify(rolls));
console.log('wrote', OUT);
