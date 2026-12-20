import { LevelEntitiesData, LevelHeightmap } from './levelData';
import { KATARA_LEVEL_B64 } from './kataraLevelData';
import { KATARA_LEVEL_ENTITIES } from './kataraLevelEntities';
import { KATARA_LEVEL_SCRIPTS } from './kataraLevelScripts';
import {
  CampaignWorldDef,
  CampaignRuntimeConfig,
  createCampaignHeightmapGenerator,
} from './campaignRuntime';

export type KataraWorldDef = CampaignWorldDef;

/** Raw rows: [name, seedSlug, rating, biome] in campaign order. */
const KATARA_WORLD_ROWS: readonly (readonly [
  string,
  string,
  number,
  string | null,
])[] = [
  ["The Voyage Begins","voyage_begins",2,"Grass"],
  ["Seperated","seperated",3,"Grass"],
  ["Preacher Panic","preacher_panic",4,"Forest"],
  ["Surrounded By Rivals","surrounded_by_rivals",5,"Grass"],
  ["Icy Madness","icy_madness",5,"Snow"],
  ["Facing Worlds","facing_worlds",6,"Grass"],
  ["Dakini's Prison","dakinis_prison",6,"Rocky"],
  ["Air Temple of Death","air_temple_of_death",7,"Rocky"],
  ["Azula's Stronghold","azulas_stronghold",8,"Volcanic"],
  ["Level 10","level_10",8,"Volcanic"],
];

/**
 * "Katara's Voyage" — the 10-level Avatar-themed solo campaign built from
 * the levl2001-levl2010.dat custom level files.
 */
export const KATARA_WORLDS: readonly KataraWorldDef[] =
  KATARA_WORLD_ROWS.map(([code, seed, rating, terrain], n) => ({
    n,
    code,
    seed,
    rating,
    terrain,
  }));

export function getKataraWorldDisplayName(world: KataraWorldDef): string {
  return world.code;
}

const KATARA_CONFIG: CampaignRuntimeConfig = {
  worlds: KATARA_WORLDS,
  heightmapsB64: KATARA_LEVEL_B64,
  entities: KATARA_LEVEL_ENTITIES,
  getDisplayName: getKataraWorldDisplayName,
  // Attach the classic AI script data: per-team cpatr attribute profiles
  // (build concurrency, hut targets, warrior/firewarrior preference, raid
  // gating, defense radius) and .hdr alliance groups between AI tribes.
  postProcessEntities: (entities, worldIndex): LevelEntitiesData => {
    const script = KATARA_LEVEL_SCRIPTS[worldIndex];
    if (!script) return entities;
    const aiProfiles: NonNullable<LevelEntitiesData['aiProfiles']> = {};
    for (const [teamId, team] of Object.entries(script.teams)) {
      aiProfiles[Number(teamId) as 2 | 3 | 4] = team.profile;
    }
    return {
      ...entities,
      aiProfiles,
      teamAlliances: script.teamAlliances as LevelEntitiesData['teamAlliances'],
    };
  },
};

const generateKatara = createCampaignHeightmapGenerator(KATARA_CONFIG);

/**
 * Generates the heightmap for a Katara's Voyage world. Terrain comes from
 * the bundled levl2001-levl2010.dat conversions; falls back to seeded
 * generation only if bundled data is missing.
 */
export function generateKataraWorldHeightmap(worldIndex: number): LevelHeightmap {
  return generateKatara(worldIndex);
}
