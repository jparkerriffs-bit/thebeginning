import { LevelEntitiesData, LevelHeightmap } from './levelData';
import { POTG_LEVEL_B64 } from './potgLevelData';
import { POTG_LEVEL_ENTITIES } from './potgLevelEntities';
import { POTG_LEVEL_SCRIPTS } from './potgLevelScripts';
import {
  CampaignWorldDef,
  CampaignRuntimeConfig,
  createCampaignHeightmapGenerator,
} from './campaignRuntime';

export type PotgWorldDef = CampaignWorldDef;

/** Raw rows: [name, seedSlug, rating, biome] in campaign order. */
const POTG_WORLD_ROWS: readonly (readonly [
  string,
  string,
  number,
  string | null,
])[] = [
  ["World at War", "world_at_war", 2, "Grass"],
  ["Eye of the doom", "eye_of_the_doom", 2, "Grass"],
  ["Level 3", "level_3", 3, "Grass"],
  ["Into the Mist", "into_the_mist", 3, "Forest"],
  ["Arena", "arena", 4, "Grass"],
  ["Behind the mountains", "behind_the_mountains", 4, "Rocky"],
  ["Stronghold", "stronghold", 5, "Grass"],
  ["Endless bind", "endless_bind", 5, "Grass"],
  ["Critical Choice", "critical_choice", 6, "Grass"],
  ["Blowback", "blowback", 6, "Grass"],
  ["Chumara's Treachery", "chumaras_treachery", 6, "Forest"],
  ["United We Stand", "united_we_stand", 7, "Grass"],
  ["Frozen Valley", "frozen_valley", 7, "Snow"],
  ["Gate of the Hell", "gate_of_the_hell", 8, "Volcanic"],
  ["Running With Scissors", "running_with_scissors", 7, "Grass"],
  ["Fallen Angel", "fallen_angel", 8, "Rocky"],
  ["Fortress of Flames", "fortress_of_flames", 8, "Volcanic"],
  ["Human vs God", "human_vs_god", 9, "Grass"],
  ["Crush Them Out", "crush_them_out", 8, "Grass"],
  ["Teleportion Trap", "teleportion_trap", 8, "Grass"],
  ["Blood for Blood", "blood_for_blood", 9, "Grass"],
  ["Volcanic Islands", "volcanic_islands", 9, "Volcanic"],
  ["Lonely Place", "lonely_place", 9, "Snow"],
  ["Darkest Hour", "darkest_hour", 10, "Rocky"],
  ["Duel in the Desert", "duel_in_the_desert", 10, "Desert"],
];

/**
 * "Path of the God Chosen" — the 25-level scenario campaign built from the
 * levl2001-levl2025.dat files in the levels-potg pack.
 */
export const POTG_WORLDS: readonly PotgWorldDef[] = POTG_WORLD_ROWS.map(
  ([code, seed, rating, terrain], n) => ({
    n,
    code,
    seed,
    rating,
    terrain,
  }),
);

export function getPotgWorldDisplayName(world: PotgWorldDef): string {
  return world.code;
}

const POTG_CONFIG: CampaignRuntimeConfig = {
  worlds: POTG_WORLDS,
  heightmapsB64: POTG_LEVEL_B64,
  entities: POTG_LEVEL_ENTITIES,
  getDisplayName: getPotgWorldDisplayName,
  // Attach the classic AI script data: per-team cpatr attribute profiles
  // (build concurrency, hut targets, warrior/firewarrior preference, raid
  // gating, defense radius) and .hdr alliance groups between AI tribes.
  postProcessEntities: (entities, worldIndex): LevelEntitiesData => {
    const script = POTG_LEVEL_SCRIPTS[worldIndex];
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

const generatePotg = createCampaignHeightmapGenerator(POTG_CONFIG);

/**
 * Generates the heightmap for a Path of the God Chosen world. Terrain comes
 * from the bundled levl2001-levl2025.dat conversions; falls back to seeded
 * generation only if bundled data is missing.
 */
export function generatePotgWorldHeightmap(worldIndex: number): LevelHeightmap {
  return generatePotg(worldIndex);
}
