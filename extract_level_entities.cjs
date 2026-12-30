const fs = require('fs');
const path = require('path');

const SRC = process.env.LEVEL_SRC || 'C:/Program Files (x86)/Bullfrog/Populous/levels';
const OUT = process.env.LEVEL_OUT || 'src/game/classicLevelEntities.ts';
const LEVELS = parseInt(process.env.LEVEL_COUNT || '25', 10);
const FIRST = parseInt(process.env.LEVEL_FIRST || '2001', 10);
const EXPORT_NAME = process.env.LEVEL_EXPORT || 'CLASSIC_LEVEL_ENTITIES';
const TYPE_NAME = process.env.LEVEL_TYPE || 'ClassicLevelEntityData';
if (!Number.isInteger(LEVELS) || LEVELS < 1 || !Number.isInteger(FIRST) || FIRST < 0) {
  throw new Error(`Invalid LEVEL_COUNT (${process.env.LEVEL_COUNT}) or LEVEL_FIRST (${process.env.LEVEL_FIRST})`);
}

// World transform matching src/game/levelData.ts
const GRID = 256;
const CELL_X = 342.6 / 255; // WORLD_SPAN_X / 255
const HALF_X = 171.3;
const CELL_Z = 288.6 / 255; // WORLD_SPAN_Z / 255
const MIN_Z = -182.3; // WORLD_MIN_Z

// Original object coords are 0-255 half-cell units; land grid is 128x128.
// Keep CLASSIC_MAP_INSET/ACTIVE_SPAN in sync with convert_levels.cjs — the
// heightmap is inset by this many cells on every side.
const CLASSIC_MAP_INSET = 24;
const ACTIVE_SPAN = 256 - CLASSIC_MAP_INSET * 2;
// Cyclic rolls matching convert_levels.cjs — see classic_rolls.json.
const ROLLS = JSON.parse(fs.readFileSync(process.env.LEVEL_ROLLS || path.join(__dirname, 'classic_rolls.json'), 'utf8'));
// Fine world-space shifts matching convert_levels.cjs fine offsets —
// applied to every decoded entity position so units stay on their terrain.
const FINE_DATA = JSON.parse(
  fs.readFileSync(process.env.LEVEL_FINE || path.join(__dirname, 'classic_fine_offsets.json'), 'utf8')
);
const FINE_OFF_W = FINE_DATA.world;
// Per-level zoom-out factor matching convert_levels.cjs — full-world maps
// get a smaller active span so land keeps a water margin at the dome rim.
const FINE_ZOOM = FINE_DATA.zoom || {};

function rollCell(v, r) {
  return ((v - r) % 128 + 128) % 128;
}

function toWorld(x, y, roll, fine, zoom) {
  // Entity coords are in the ORIGINAL (unrolled) 128-cell space; the
  // heightmap was rolled by (roll.x, roll.z), so shift cells to match.
  const cx = Math.max(0, Math.min(127, rollCell(Math.floor(x / 2), roll.x)));
  const cz = Math.max(0, Math.min(127, rollCell(Math.floor(y / 2), roll.z)));
  // Cell center in source space is u = cx + 0.5; grid pos follows the
  // same (possibly zoomed) inset mapping used for the heightmap.
  const span = ACTIVE_SPAN * (zoom || 1);
  const gx0 = 128 - span / 2;
  const gx = gx0 + ((cx + 1) / 128) * span - 0.5;
  const gz = gx0 + ((cz + 1) / 128) * span - 0.5;
  return {
    x: Math.round((gx * CELL_X - HALF_X + (fine ? fine.x : 0)) * 100) / 100,
    z: Math.round((gz * CELL_Z + MIN_Z + (fine ? fine.z : 0)) * 100) / 100,
    cx,
    cz,
  };
}

const BUILDING_MODELS = {
  4: 'tower',
  5: 'temple',
  6: 'spy_train',
  7: 'warrior_train',
  8: 'fw_train',
  13: 'boat_hut',
  14: 'boat_hut',
  15: 'ballon_hut',
  16: 'ballon_hut',
};
const COLORS = ['blue', 'red', 'yellow', 'green'];
const TREE_TIERS = { 1: 'small', 2: 'small', 3: 'medium', 4: 'medium', 5: 'large', 6: 'giant' };

function extract(datPath, roll, fine, zoom) {
  const b = fs.readFileSync(datPath);
  if (b.length < 0x8000) {
    throw new Error(`Truncated level file (${b.length} bytes): ${datPath}`);
  }
  const rawHeights = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + 0x8000));
  // Rolled heights matching convert_levels.cjs so landAt() agrees with
  // the rolled cell coords produced by toWorld().
  const heights = new Int16Array(128 * 128);
  for (let z = 0; z < 128; z++) {
    for (let x = 0; x < 128; x++) {
      heights[z * 128 + x] = rawHeights[(((z + roll.z) % 128 + 128) % 128) * 128 + (((x + roll.x) % 128 + 128) % 128)];
    }
  }
  const landAt = (cx, cz) => heights[cz * 128 + cx] > 8;

  const start = 0x14043;
  const end = 0x2edf2;
  const out = {
    spawns: {},
    generals: {},
    knights: [],
    wildmen: [],
    trees: [],
    huts: [],
    levelBuildings: [],
    triggers: [],
    effects: [],
    discoveries: [],
    scenery: [],
  };
  const ownerPts = {}; // owner -> {huts:[], units:[], shamans:[], buildings:[]}
  const stats = { total: 0, offLand: {} };

  const bump = (cat, ok) => {
    if (!ok) stats.offLand[cat] = (stats.offLand[cat] || 0) + 1;
  };

  for (let off = start; off + 55 <= b.length && off <= end; off += 55) {
    let nonzero = false;
    for (let i = 0; i < 8; i++) if (b[off + i] !== 0) { nonzero = true; break; }
    if (!nonzero) {
      let rest = false;
      for (let i = 8; i < 55; i++) if (b[off + i] !== 0) { rest = true; break; }
      if (!rest) break;
    }
    stats.total++;
    const model = b[off];
    const type = b[off + 1];
    const owner = b.readInt8(off + 2);
    const x = b.readInt16BE(off + 3);
    const y = b.readInt16BE(off + 5);
    // Skip unused/corrupt slots with out-of-range coordinates
    if (x < 0 || x > 255 || y < 0 || y > 255) continue;
    const w = toWorld(x, y, roll, fine, zoom);
    const ok = landAt(w.cx, w.cz);
    const color = owner >= 0 && owner < 4 ? COLORS[owner] : null;

    if (type === 5 && TREE_TIERS[model]) {
      out.trees.push({ x: w.x, z: w.z, sizeTier: TREE_TIERS[model], rotY: ((b.readInt16BE(off + 10) || 0) * Math.PI) / 180 });
      bump('trees', ok);
    } else if (type === 2 && (model === 1 || model === 2 || model === 3)) {
      out.huts.push({ x: w.x, z: w.z, stage: model });
      bump('huts', ok);
      if (owner >= 0 && owner < 4) (ownerPts[owner] = ownerPts[owner] || { huts: [], units: [], shamans: [], buildings: [] }).huts.push(w);
    } else if (type === 2 && BUILDING_MODELS[model] && color) {
      out.levelBuildings.push({ x: w.x, z: w.z, modelId: `${BUILDING_MODELS[model]}_${color}`, rotY: 0 });
      bump('buildings', ok);
      if (owner >= 0 && owner < 4) (ownerPts[owner] = ownerPts[owner] || { huts: [], units: [], shamans: [], buildings: [] }).buildings.push(w);
    } else if (type === 1) {
      if (model === 1) {
        out.wildmen.push({ x: w.x, z: w.z });
        bump('wildmen', ok);
      } else if ((model === 2 || model === 3 || model === 4 || model === 5 || model === 6) && owner >= 0 && owner < 4) {
        // Brave/Warrior/Preacher/Spy/Firewarrior — all starting military units
        out.knights.push({ x: w.x, z: w.z });
        bump('knights', ok);
        (ownerPts[owner] = ownerPts[owner] || { huts: [], units: [], shamans: [], buildings: [] }).units.push(w);
      } else if (model === 7 && owner >= 0 && owner < 4) {
        (ownerPts[owner] = ownerPts[owner] || { huts: [], units: [], shamans: [], buildings: [] }).shamans.push(w);
      }
    } else if (type === 5) {
      // Non-tree scenery: stone heads, totems, pillars, portals, etc.
      // Model 18/19 carry a variant byte at offset 16 (top/sub-level scenery num).
      out.scenery.push({ x: w.x, z: w.z, model, variant: model >= 18 ? b[off + 16] : 0 });
      bump('scenery', ok);
    } else if (type === 6 && model === 6) {
      // Trigger record (all fields big-endian, 0-based byte offsets)
      const effectIndices = [];
      for (let i = 0; i < 10; i++) {
        // Post-header fields are little-endian; values are 1-based object indices
        effectIndices.push(b.readUInt16LE(off + 13 + i * 2));
      }
      out.triggers.push({
        x: w.x,
        z: w.z,
        triggerType: b[off + 7],
        cellRadius: b[off + 8],
        randomValue: b[off + 9],
        numOccurrences: b.readInt8(off + 10),
        triggerCount: b.readUInt16LE(off + 11),
        effectIndices,
        prayTime: b.readUInt16LE(off + 33),
        startInactive: b[off + 35],
        createOwned: b[off + 36],
        inactiveTime: b.readInt16LE(off + 37),
      });
      bump('triggers', ok);
    } else if (type === 6 && model === 2) {
      // Discovery record
      out.discoveries.push({
        x: w.x,
        z: w.z,
        discoveryType: b[off + 7],
        discoveryModel: b[off + 8],
        availability: b[off + 9],
        triggerType: b[off + 10],
        mana: b.readInt32BE(off + 11),
      });
      bump('discoveries', ok);
    } else if (type === 7) {
      // Effect record: raw parameter bytes (offsets 7..54) preserved verbatim
      const params = [];
      for (let i = 7; i < 55; i++) params.push(b[off + i]);
      out.effects.push({ x: w.x, z: w.z, model, params });
      bump('effects', ok);
    }
  }

  // Infer spawn/general per tribe. The shaman is the tribe leader and marks
  // the canonical start position; fall back to the starting-army centroid,
  // then hut/building clusters. (Huts now excludes towers/temples so distant
  // structures can't drag the spawn off the settlement.)
  const centroid = (pts) => pts.length
    ? { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, z: pts.reduce((s, p) => s + p.z, 0) / pts.length }
    : null;
  for (const [o, d] of Object.entries(ownerPts)) {
    const team = 'team' + (Number(o) + 1);
    const general = d.shamans[0] ? { x: d.shamans[0].x, z: d.shamans[0].z } : centroid(d.units) || centroid(d.huts) || centroid(d.buildings);
    const spawn = d.shamans[0] || centroid(d.units) || centroid(d.huts) || centroid(d.buildings) || general;
    if (general) out.generals[team] = { x: Math.round(general.x * 100) / 100, z: Math.round(general.z * 100) / 100 };
    if (spawn) out.spawns[team] = { x: Math.round(spawn.x * 100) / 100, z: Math.round(spawn.z * 100) / 100 };
  }

  return { out, stats };
}

const parts = [];
for (let i = 0; i < LEVELS; i++) {
  const n = FIRST + i;
  const p = path.join(SRC, `levl${n}.dat`);
  if (!fs.existsSync(p)) { parts.push('null'); continue; }
  const roll = ROLLS[String(i + 1)] || { x: 0, z: 0 };
  const { out, stats } = extract(p, roll, FINE_OFF_W[i + 1], FINE_ZOOM[String(i + 1)]);
  const offTotal = Object.values(stats.offLand).reduce((a, b) => a + b, 0);
  console.log(`levl${n}: objs=${stats.total} trees=${out.trees.length} huts=${out.huts.length} bldgs=${out.levelBuildings.length} knights=${out.knights.length} wildmen=${out.wildmen.length} trig=${out.triggers.length} fx=${out.effects.length} disc=${out.discoveries.length} scen=${out.scenery.length} spawns=${Object.keys(out.spawns).join(',')} offLand=${offTotal}${offTotal ? ' ' + JSON.stringify(stats.offLand) : ''}`);
  parts.push(JSON.stringify(out));
}

const ts = `// AUTO-GENERATED from original Populous levl${FIRST}-levl${FIRST + LEVELS - 1}.dat object data.
// Units, huts, buildings, trees, and inferred tribe spawn points decoded
// from the 55-byte object records (types: 1=followers, 2=buildings,
// 5=scenery, 6=general/triggers).
import type { LevelBuildingModelId } from './levelBuildingModels';

export interface ${TYPE_NAME} {
  spawns: Partial<Record<
    'team1' | 'team2' | 'team3' | 'team4' | 'team5' | 'team6' | 'team7' | 'team8',
    { x: number; z: number }
  >>;
  generals: Partial<Record<
    'team1' | 'team2' | 'team3' | 'team4' | 'team5' | 'team6' | 'team7' | 'team8',
    { x: number; z: number }
  >>;
  knights: { x: number; z: number }[];
  wildmen: { x: number; z: number }[];
  trees: { x: number; z: number; sizeTier: 'small' | 'medium' | 'large' | 'giant'; rotY: number }[];
  huts: { x: number; z: number; stage: 1 | 2 | 3 }[];
  levelBuildings: { x: number; z: number; modelId: LevelBuildingModelId; rotY: number }[];
  triggers: {
    x: number;
    z: number;
    triggerType: number;
    cellRadius: number;
    randomValue: number;
    numOccurrences: number;
    triggerCount: number;
    effectIndices: number[];
    prayTime: number;
    startInactive: number;
    createOwned: number;
    inactiveTime: number;
  }[];
  effects: {
    x: number;
    z: number;
    model: number;
    /** Raw parameter bytes (record offsets 7-54), endianness preserved. */
    params: number[];
  }[];
  discoveries: {
    x: number;
    z: number;
    discoveryType: number;
    discoveryModel: number;
    availability: number;
    triggerType: number;
    mana: number;
  }[];
  scenery: { x: number; z: number; model: number; variant: number }[];
}

export const ${EXPORT_NAME}: readonly (${TYPE_NAME} | null)[] = [
${parts.join(',\n')}
];
`;
fs.writeFileSync(OUT, ts);
console.log('wrote', OUT, (ts.length / 1024).toFixed(0) + 'KB');
