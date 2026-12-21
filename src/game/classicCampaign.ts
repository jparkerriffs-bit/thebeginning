import { createDefaultLevelHeightmap, LevelHeightmap } from './levelData';
import { CLASSIC_LEVEL_B64 } from './classicLevelData';
import { CLASSIC_LEVEL_ENTITIES } from './classicLevelEntities';
import {
  CampaignWorldDef,
  CampaignRuntimeConfig,
  createCampaignHeightmapGenerator,
} from './campaignRuntime';

export type ClassicWorldDef = CampaignWorldDef;

/** Raw rows: [name, seedSlug, rating, biome] in campaign order. */
const CLASSIC_WORLD_ROWS: readonly (readonly [
  string,
  string,
  number,
  string | null,
])[] = [
  ["The Journey Begins","journey_begins",2,"Grass"],
  ["Night Falls","night_falls",3,"Grass"],
  ["Crisis of Faith","crisis_of_faith",4,"Grass"],
  ["Combined Forces","combined_forces",4,"Grass"],
  ["Death From Above","death_from_above",5,"Rocky"],
  ["Building Bridges","building_bridges",5,"Grass"],
  ["Unseen Enemy","unseen_enemy",5,"Forest"],
  ["Continental Divide","continental_divide",6,"Grass"],
  ["Fire In The Mist","fire_in_the_mist",6,"Volcanic"],
  ["From The Depths","from_the_depths",6,"Snow"],
  ["Treacherous Souls","treacherous_souls",7,"Rocky"],
  ["An Easy Target","an_easy_target",7,"Desert"],
  ["Aerial Bombardment","aerial_bombardment",7,"Grass"],
  ["Attacked From All Sides","attacked_from_all_sides",8,"Grass"],
  ["Incarcerated","incarcerated",8,"Rocky"],
  ["Bloodlust","bloodlust",8,"Volcanic"],
  ["Middle Ground","middle_ground",8,"Grass"],
  ["Head Hunter","head_hunter",9,"Forest"],
  ["Unlikely Allies","unlikely_allies",9,"Grass"],
  ["Archipelago","archipelago",9,"Grass"],
  ["Fractured Earth","fractured_earth",9,"Rocky"],
  ["Solo","solo",10,"Snow"],
  ["Inferno","inferno",10,"Volcanic"],
  ["Journey's End","journeys_end",10,"Volcanic"],
  ["The Beginning","the_beginning",10,"Grass"],
];

/**
 * The 25-level single-player campaign from the original Populous:
 * The Beginning, remade for Reincarnated The Ending.
 */
export const CLASSIC_WORLDS: readonly ClassicWorldDef[] =
  CLASSIC_WORLD_ROWS.map(([code, seed, rating, terrain], n) => ({
    n,
    code,
    seed,
    rating,
    terrain,
  }));

export function getClassicWorldDisplayName(world: ClassicWorldDef): string {
  return world.code;
}

const CLASSIC_CONFIG: CampaignRuntimeConfig = {
  worlds: CLASSIC_WORLDS,
  heightmapsB64: CLASSIC_LEVEL_B64,
  entities: CLASSIC_LEVEL_ENTITIES,
  getDisplayName: getClassicWorldDisplayName,
};

const generateClassic = createCampaignHeightmapGenerator(CLASSIC_CONFIG);

/**
 * Generates the heightmap for a classic campaign world. Terrain comes from
 * the original levl2001-levl2025.dat files; falls back to seeded generation
 * only if bundled data is missing.
 */
export function generateClassicWorldHeightmap(worldIndex: number): LevelHeightmap {
  // World 17 ("Middle Ground", 0-based index 16) is synced 1:1 with Pressured Point
  // on Bastions Ridge — exact same land, trees, and basic sprites with no premade
  // buildings or scripts.
  if (worldIndex === 16) {
    return createDefaultLevelHeightmap('Middle Ground');
  }
  return generateClassic(worldIndex);
}
