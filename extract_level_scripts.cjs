// Extracts the AI script linkage and attribute profiles for the Katara's
// Voyage campaign from each level's .hdr (computer-player script indices,
// allies, availability masks, markers) and the matching cpatrNNN.dat
// attribute files (per-AI-tribe tuning values documented on the Populous
// wiki: Attribute_File).
//
// Output: src/game/kataraLevelScripts.ts
const fs = require('fs');
const path = require('path');

const SRC = process.env.LEVEL_SRC || path.join(__dirname, 'levels');
const OUT = process.env.SCRIPTS_OUT || 'src/game/kataraLevelScripts.ts';
const COUNT = parseInt(process.env.LEVEL_COUNT || '10', 10);
const FIRST = parseInt(process.env.LEVEL_FIRST || '2001', 10);
if (!Number.isInteger(COUNT) || COUNT < 1 || !Number.isInteger(FIRST) || FIRST < 0) {
  throw new Error(`Invalid LEVEL_COUNT (${process.env.LEVEL_COUNT}) or LEVEL_FIRST (${process.env.LEVEL_FIRST})`);
}

// cpatr attribute byte offsets (decimal, per Populous wiki Attribute_File)
const A = {
  expansion: 1,
  prefSpyTrains: 2,
  prefReligiousTrains: 3,
  warriorTrains: 4,
  firewarriorTrains: 5,
  prefSpyPeople: 6,
  prefReligiousPeople: 7,
  prefWarriorPeople: 8,
  prefFirewarriorPeople: 9,
  maxBuildingsOnGo: 10,
  housePercentage: 11,
  awayBrave: 12,
  awayWarrior: 13,
  awayReligious: 14,
  defenseRadIncr: 15,
  maxDefensiveActions: 16,
  awaySpy: 17,
  awayFirewarrior: 18,
  attackPercentage: 19,
  awayShaman: 20,
  peoplePerBoat: 21,
  peoplePerBalloon: 22,
  dontUseBoats: 23,
  maxSpyAttacks: 24,
  enemySpyMaxStand: 25,
  maxAttacks: 26,
  emptyAtWaypoint: 27,
  spyCheckFrequency: 28,
  retreatValue: 29,
  baseUnderAttackRetreat: 30,
  randomBuildSide: 31,
  usePreacherForDefence: 32,
  shamenBlast: 33,
  maxTrainAtOnce: 34,
  groupOption: 35,
  prefBoatHuts: 36,
  prefBalloonHuts: 37,
  prefBoatDrivers: 38,
  prefBalloonDrivers: 39,
  fightStopDistance: 40,
  spyDiscoverChance: 41,
  countPreachDamage: 42,
  dontGroupAtDt: 43,
  spellDelay: 44,
  dontDeleteUselessBoatHouse: 45,
  boatHouseBroken: 46,
  dontAutoTrainPreachers: 47,
};

function readCpatr(num) {
  const p = path.join(SRC, `cpatr${String(num).padStart(3, '0')}.dat`);
  if (!fs.existsSync(p)) return null;
  const b = fs.readFileSync(p);
  if (b.length < 88) return null;
  const attrs = {};
  for (const [k, off] of Object.entries(A)) attrs[k] = b[off];
  // AI player name: fixed field at offset 48, null-padded
  let name = '';
  for (let i = 48; i < 82; i++) {
    const c = b[i];
    if (c === 0) break;
    if (c >= 32 && c < 127) name += String.fromCharCode(c);
  }
  return {
    name: name.trim() || `Attr ${num}`,
    attrs,
    // NOTE: bytes 80+ are small integer fields (counts/ids), not the
    // bitmask layout older docs describe — left undecoded.
  };
}

// hdr allies: one byte per tribe (B,R,Y,G); low nibble bits = allied tribes
function buildAllianceGroups(allies) {
  // mutual alliance edges between color indices 0..3
  const parent = [0, 1, 2, 3];
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => { parent[find(a)] = find(b); };
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 4; b++) {
      const aAlliesB = (allies[a] >> b) & 1;
      const bAlliesA = (allies[b] >> a) & 1;
      if (aAlliesB && bAlliesA) union(a, b);
    }
  }
  // group ids: components of size > 1 get 1..k, singletons get 0
  const compSize = {};
  for (let i = 0; i < 4; i++) {
    const r = find(i);
    compSize[r] = (compSize[r] || 0) + 1;
  }
  const compGroup = {};
  let nextGroup = 1;
  const groups = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    const r = find(i);
    if (compSize[r] > 1) {
      if (!(r in compGroup)) compGroup[r] = nextGroup++;
      groups[i] = compGroup[r];
    }
  }
  return groups; // index = color 0..3 -> group id (0 = no alliance)
}

const levels = [];
for (let i = 0; i < COUNT; i++) {
  const idx = i + 1;
  const n = FIRST + i;
  const hdrPath = path.join(SRC, `levl${n}.hdr`);
  if (!fs.existsSync(hdrPath)) {
    console.log('missing hdr', hdrPath);
    levels.push(null);
    continue;
  }
  const h = fs.readFileSync(hdrPath);
  if (h.length < 0x64 + 200) {
    console.log('truncated hdr', hdrPath, h.length);
    levels.push(null);
    continue;
  }
  const numPlayers = h[0x58];
  // script indices for colors Red,Yellow,Green -> our teams 2,3,4
  const scriptNums = [h[0x59], h[0x5a], h[0x5b]];
  const alliesBytes = [h[0x5c], h[0x5d], h[0x5e], h[0x5f]];
  const groups = buildAllianceGroups(alliesBytes);

  // markers: 100 X/Y byte pairs at 0x64 (128-cell coords)
  const markers = [];
  for (let m = 0; m < 100; m++) {
    const mx = h[0x64 + m * 2];
    const my = h[0x65 + m * 2];
    if (mx || my) markers.push({ x: mx, y: my });
  }

  // player-facing availability (raw longs, kept for future restrictions)
  const spellsAvailable = h.readUInt32BE(0x00);
  const buildingsAvailable = h.readUInt32BE(0x04);
  const buildingsLevel = h.readUInt32BE(0x08);
  const buildingsOnce = h.readUInt32BE(0x0c);
  const spellsNotCharging = h.readUInt32BE(0x10);

  const teams = {};
  for (let colorIdx = 1; colorIdx <= 3; colorIdx++) {
    // color present iff colorIdx < numPlayers
    if (colorIdx >= numPlayers) continue;
    const scriptNum = scriptNums[colorIdx - 1];
    if (!scriptNum) continue; // 0 = no computer script for this tribe
    const teamId = colorIdx + 1; // Red->2, Yellow->3, Green->4
    const atr = readCpatr(scriptNum);
    if (!atr) {
      console.log(`  L${idx} team${teamId}: cpscr/cpatr ${scriptNum} missing`);
      continue;
    }
    const at = atr.attrs;
    teams[teamId] = {
      scriptNumber: scriptNum,
      scriptName: atr.name,
      profile: {
        expansion: at.expansion,
        maxBuildingsOnGo: at.maxBuildingsOnGo,
        housePercentage: at.housePercentage,
        maxAttacks: at.maxAttacks,
        attackPercentage: at.attackPercentage,
        defenseRadIncr: at.defenseRadIncr,
        warriorTrains: at.warriorTrains,
        firewarriorTrains: at.firewarriorTrains,
        religiousTrains: at.prefReligiousTrains,
        spyTrains: at.prefSpyTrains,
        maxTrainAtOnce: at.maxTrainAtOnce,
        prefBoatHuts: at.prefBoatHuts,
        prefBalloonHuts: at.prefBalloonHuts,
        dontUseBoats: at.dontUseBoats,
        // derived tuning consumed by the engine AI — only set when the
        // attribute carries a real value (0 = unset, scripts override at
        // runtime anyway)
        ...(at.housePercentage > 0
          ? { hutTarget: Math.max(6, Math.min(70, Math.round(6 + at.housePercentage * 0.65))) }
          : {}),
      },
    };
  }

  // alliance groups -> engine format (group id > 0 means allied)
  const teamAlliances = {};
  for (let colorIdx = 0; colorIdx < 4; colorIdx++) {
    if (colorIdx >= numPlayers) continue;
    const g = groups[colorIdx];
    if (g > 0) teamAlliances[colorIdx + 1] = g;
  }

  console.log(
    `L${String(idx).padStart(2, '0')} players=${numPlayers} ` +
    `scripts=${scriptNums.map((s) => (s ? s : '-')).join('/')} ` +
    `teams=[${Object.keys(teams).map((t) => `t${t}:${teams[t].scriptNumber}`).join(',')}] ` +
    `alliances=${JSON.stringify(teamAlliances)} markers=${markers.length}`
  );
  for (const [t, d] of Object.entries(teams)) {
    const p = d.profile;
    console.log(`    team${t} "${d.scriptName}" exp=${p.expansion} hut%=${p.housePercentage} bldgsOnGo=${p.maxBuildingsOnGo} maxAtk=${p.maxAttacks} atk%=${p.attackPercentage} defRad+=${p.defenseRadIncr} wTr=${p.warriorTrains} fwTr=${p.firewarriorTrains} hutTarget=${p.hutTarget}`);
  }

  levels.push({
    numPlayers,
    teams,
    teamAlliances,
    markers,
    spellsAvailable,
    buildingsAvailable,
    buildingsLevel,
    buildingsOnce,
    spellsNotCharging,
    colorScheme: h[0x60],
    treeStyle: h[0x61],
    levelFlags: h[0x62],
  });
}

const SCRIPTS_EXPORT = process.env.SCRIPTS_EXPORT || 'KATARA_LEVEL_SCRIPTS';
const SCRIPTS_TYPE = process.env.SCRIPTS_TYPE || 'KataraLevelScriptData';
const SCRIPTS_TITLE = process.env.SCRIPTS_TITLE || "Katara's Voyage";

const ts = `// AUTO-GENERATED from ${SCRIPTS_TITLE} .hdr + cpatr*.dat AI files.
// Per-level computer-player script indices, alliance groups, markers, and
// cpatr attribute profiles that tune each AI tribe's build/train/raid
// behavior in the engine.
import type { AiScriptProfile } from './levelData';

export interface ${SCRIPTS_TYPE} {
  numPlayers: number;
  /** AI tribes keyed by engine team id (2=Red, 3=Yellow, 4=Green). */
  teams: Partial<
    Record<
      2 | 3 | 4,
      { scriptNumber: number; scriptName: string; profile: AiScriptProfile }
    >
  >;
  /** Alliance group ids per engine team (0/absent = no alliance). */
  teamAlliances: Partial<Record<number, number>>;
  markers: { x: number; y: number }[];
  spellsAvailable: number;
  buildingsAvailable: number;
  buildingsLevel: number;
  buildingsOnce: number;
  spellsNotCharging: number;
  colorScheme: number;
  treeStyle: number;
  levelFlags: number;
}

export const ${SCRIPTS_EXPORT}: readonly (${SCRIPTS_TYPE} | null)[] = [
${levels.map((l) => (l ? JSON.stringify(l) : 'null')).join(',\n')}
];
`;
fs.writeFileSync(OUT, ts);
console.log('wrote', OUT, (ts.length / 1024).toFixed(0) + 'KB');
