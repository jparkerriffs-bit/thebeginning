import * as THREE from 'three';
import { getSharedRetroTextures } from './buildingDecor';
import { SPELL_DEFINITIONS, SpellId } from './constants';
import type {
  LevelEntitiesData,
  LevelMonumentDiscovery,
  LevelMonumentTrigger,
} from './levelData';

export type MonumentKind =
  | 'stone_head'
  | 'totem_pole'
  | 'vault'
  | 'obelisk'
  | 'gargoyle';

export interface MonumentSnapshot {
  id: string;
  kind: MonumentKind;
  label: string;
  x: number;
  z: number;
  owner: number | null;
  progress: number;
  prayTime: number;
  worshippers: number;
  triggerCount: number;
  active: boolean;
  praying: boolean;
  interrupted: boolean;
  triggeredCount: number;
  requiresShaman: boolean;
  focused: boolean;
  /** 0..1 fraction of full worship speed (halves per missing worshipper). */
  worshipRate: number;
  /** Seconds until the next reward at the current worship speed, if rising. */
  secondsRemaining: number | null;
}

export interface WorshipUpdateContext {
  dt: number;
  elapsed: number;
  /** Outdoor followers belonging to the local (blue) tribe. */
  playerFollowers: Array<{ id?: string; x: number; z: number }>;
  /** Nearby rival units that can interrupt worship. */
  enemyUnits: Array<{ x: number; z: number; team: number }>;
  /** True when the local General is a Shaman (required by Vaults/Obelisks/Gargoyles). */
  shamanAlive: boolean;
  onNotice: (message: string) => void;
  grantSpellCharge: (spellId: SpellId) => boolean;
  revokeSpellCharge: (spellId: SpellId) => boolean;
  unlockSpellCharging: (spellId: SpellId) => void;
  onMapEvent?: (
    kind: MonumentKind,
    effectIndex: number,
    x: number,
    z: number,
  ) => void;
}

export interface WorshipSystem {
  group: THREE.Group;
  getClickableTargets: () => THREE.Object3D[];
  getMonumentByObject: (object: THREE.Object3D) => MonumentSnapshot | null;
  startPraying: (id: string) => boolean;
  focussedMonumentId: (id: string | null) => void;
  /** Enemy Convert impact hypnotises nearby followers and interrupts worship. */
  hypnotizeNear: (x: number, z: number, radius: number, duration: number) => number;
  update: (context: WorshipUpdateContext) => void;
  getSnapshots: () => MonumentSnapshot[];
  /** Ids of local followers currently kneeling in worship this frame. */
  getPrayingFollowerIds: () => ReadonlySet<string>;
  resetForMap: (entities: LevelEntitiesData | null | undefined) => void;
  dispose: () => void;
}

interface MonumentState {
  id: string;
  kind: MonumentKind;
  label: string;
  x: number;
  z: number;
  root: THREE.Group;
  clickables: THREE.Object3D[];
  glowMat: THREE.MeshBasicMaterial;
  trigger: LevelMonumentTrigger;
  discovery: LevelMonumentDiscovery | null;
  effectIndices: number[];
  radius: number;
  prayTime: number;
  triggerCount: number;
  progress: number;
  praying: boolean;
  worshippers: number;
  owner: number | null;
  active: boolean;
  availableAt: number;
  interrupted: boolean;
  triggeredCount: number;
  fallbackGranted: boolean;
  hypnotizedUntil: number;
  lastInterferenceNotice: number;
  temporaryRewards: Array<{ spellId: SpellId; revokeAt: number }>;
  worshipRate: number;
  secondsRemaining: number | null;
  groundY: number;
  sinkDepth: number;
  sinkOffset: number;
  sinkTarget: number;
}

const MONUMENT_STYLES: Record<
  MonumentKind,
  { label: string; color: number; glow: number; height: number }
> = {
  stone_head: {
    label: 'Carved Totem Pole',
    color: 0x8f5b34,
    glow: 0x86efac,
    height: 4.3,
  },
  totem_pole: {
    label: 'Spirit Totem Pole',
    color: 0x9a6338,
    glow: 0xfbbf24,
    height: 4.6,
  },
  vault: {
    label: 'Ancestral Medicine Wheel',
    color: 0x7a8086,
    glow: 0x93c5fd,
    height: 2.1,
  },
  obelisk: {
    label: 'Petroglyph Monolith',
    color: 0x6c727a,
    glow: 0xc4b5fd,
    height: 4.8,
  },
  gargoyle: {
    label: 'Raven Spirit Idol',
    color: 0x59606a,
    glow: 0xfca5a5,
    height: 3.4,
  },
};

const HIGH_LEVEL_SPELLS: SpellId[] = [
  'firestorm',
  'volcano',
  'earthquake',
  'lightning',
];
const BLUE_FALLBACK_SPELLS: SpellId[] = ['convert', 'blast', 'swarm'];
const ALL_SPELL_IDS = SPELL_DEFINITIONS.map((def) => def.id);

function classifyMonument(
  trigger: LevelMonumentTrigger,
  discovery: LevelMonumentDiscovery | null,
  hasStoneHeadScenery: boolean,
): MonumentKind {
  if (trigger.triggerType === 5) return 'obelisk';
  if (trigger.triggerType === 3) return 'vault';
  if (trigger.triggerType === 2) return 'gargoyle';
  if (discovery?.discoveryType === 11) return 'stone_head';
  if (discovery?.discoveryType === 2) return 'gargoyle';
  if (discovery?.discoveryType === 6) return 'vault';
  if (trigger.triggerType === 4) return 'obelisk';
  // Stone-head scenery props (model 9) mark the actual statue position —
  // discovery records are sparse map markers and often missing, so a
  // trigger sitting on a stone head is a stone head even without one.
  if (hasStoneHeadScenery) return 'stone_head';
  return 'totem_pole';
}

function spellForEffect(effectIndex: number): SpellId {
  if (!Number.isFinite(effectIndex) || effectIndex <= 0) {
    return ALL_SPELL_IDS[Math.floor(Math.random() * ALL_SPELL_IDS.length)]!;
  }
  return ALL_SPELL_IDS[effectIndex % ALL_SPELL_IDS.length]!;
}

function createMonumentVisual(
  kind: MonumentKind,
  id: string,
  groundY: number,
): { root: THREE.Group; clickables: THREE.Object3D[]; glowMat: THREE.MeshBasicMaterial } {
  const style = MONUMENT_STYLES[kind];
  const root = new THREE.Group();
  root.position.y = groundY;

  const retroTex = getSharedRetroTextures();
  const isWoodMonument = kind === 'stone_head' || kind === 'totem_pole';

  const material = new THREE.MeshStandardMaterial({
    color: isWoodMonument ? 0xd9c7b2 : 0xd6d9d5,
    map: isWoodMonument ? retroTex.carvedCedar : retroTex.stone,
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: style.glow,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });

  const add = (geometry: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData = { kind: 'monument', monumentId: id };
    // Ensure monuments are always raycastable and never culled
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };

  if (kind === 'stone_head' || kind === 'totem_pole') {
    // Carved Pacific Northwest Cedar Totem Pole (retro pixelated weathered cedar & muted earth pigments)
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xc8cbc7,
      map: retroTex.darkStone,
      roughness: 0.95,
      flatShading: true,
    });
    const crimsonMat = new THREE.MeshStandardMaterial({
      color: 0x874035,
      map: retroTex.carvedCedar,
      roughness: 0.92,
      flatShading: true,
    });
    const turquoiseMat = new THREE.MeshStandardMaterial({
      color: 0x487670,
      map: retroTex.carvedCedar,
      roughness: 0.91,
      flatShading: true,
    });
    const charcoalMat = new THREE.MeshStandardMaterial({
      color: 0x3b3835,
      map: retroTex.charred,
      roughness: 0.96,
      flatShading: true,
    });
    const ochreMat = new THREE.MeshStandardMaterial({
      color: 0xb39058,
      map: retroTex.carvedCedar,
      roughness: 0.91,
      flatShading: true,
    });

    const base = add(new THREE.CylinderGeometry(0.92, 1.16, 0.42, 8), plinthMat);
    base.position.y = 0.21;

    // 4 stacked carved spirit faces
    const bandMats = [crimsonMat, turquoiseMat, ochreMat, charcoalMat];
    for (let i = 0; i < 4; i++) {
      const segY = 0.82 + i * 0.94;
      const rTop = 0.48 - i * 0.03;
      const rBot = 0.56 - i * 0.03;
      const trunk = add(new THREE.CylinderGeometry(rTop, rBot, 0.94, 8), material);
      trunk.position.y = segY;

      // Painted spirit collar & brow band
      const band = add(
        new THREE.CylinderGeometry(rTop + 0.03, rBot + 0.02, 0.22, 8),
        bandMats[i % bandMats.length],
      );
      band.position.y = segY + 0.24;

      // Carved eyes + snout/nose relief on front face (+Z)
      for (const ex of [-0.18, 0.18]) {
        const eye = add(new THREE.BoxGeometry(0.14, 0.1, 0.1), charcoalMat);
        eye.position.set(ex, segY + 0.1, rBot * 0.92);
      }
      const snout = add(
        new THREE.BoxGeometry(0.24, 0.2, 0.24),
        i === 3 ? ochreMat : material,
      );
      snout.position.set(0, segY - 0.12, rBot * 0.98);
    }

    // Crown Thunderbird / Raven curved beak & sweeping carved wings
    const beak = add(new THREE.ConeGeometry(0.22, 0.72, 4), ochreMat);
    beak.rotation.x = Math.PI / 2 + 0.15;
    beak.position.set(0, 3.68, 0.68);

    const wingL = add(new THREE.BoxGeometry(1.42, 0.44, 0.18), turquoiseMat);
    wingL.position.set(-0.98, 3.68, -0.05);
    wingL.rotation.z = 0.18;
    wingL.rotation.y = 0.12;

    const wingR = add(new THREE.BoxGeometry(1.42, 0.44, 0.18), turquoiseMat);
    wingR.position.set(0.98, 3.68, -0.05);
    wingR.rotation.z = -0.18;
    wingR.rotation.y = -0.12;

    // Crimson feather tips on wings
    for (const side of [-1, 1]) {
      const tip = add(new THREE.BoxGeometry(0.42, 0.26, 0.2), crimsonMat);
      tip.position.set(side * 1.56, 3.82, -0.08);
      tip.rotation.z = -side * 0.26;
    }
  } else if (kind === 'vault') {
    // Ancestral Medicine Wheel:
    // Sacred circle of weathered grey boulders, 4 cardinal stone spokes meeting
    // a central cairn with glowing ancestral ember, and 4 cedar prayer poles.
    const darkStoneMat = new THREE.MeshStandardMaterial({
      color: 0xc2c6c7,
      map: retroTex.darkStone,
      roughness: 0.95,
      flatShading: true,
    });
    const cedarMat = new THREE.MeshStandardMaterial({
      color: 0xd5c4ae,
      map: retroTex.cedar,
      roughness: 0.93,
      flatShading: true,
    });
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0x853b1b,
      emissive: style.glow,
      emissiveIntensity: 0.72,
      roughness: 0.78,
    });
    const cardinalColors = [0xd9d4c7, 0x9c3a32, 0xb8933d, 0x35393d];

    // Outer circle of 16 standing/weathered granite stones
    const outerRadius = 1.62;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const boulder = add(
        new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.04, 0),
        i % 2 === 0 ? material : darkStoneMat,
      );
      boulder.position.set(
        Math.cos(a) * outerRadius,
        0.16,
        Math.sin(a) * outerRadius,
      );
      boulder.scale.set(1.1, 0.72, 0.95);
      boulder.rotation.y = a;
    }

    // 4 cardinal stone spokes & cedar prayer poles with colored spirit flags
    for (let c = 0; c < 4; c++) {
      const a = (c * Math.PI) / 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      for (let s = 1; s <= 3; s++) {
        const dist = 0.45 + s * 0.34;
        const spokeStone = add(
          new THREE.DodecahedronGeometry(0.14, 0),
          darkStoneMat,
        );
        spokeStone.position.set(cosA * dist, 0.08, sinA * dist);
        spokeStone.scale.set(1.2, 0.55, 0.9);
      }

      const pole = add(new THREE.CylinderGeometry(0.05, 0.065, 1.95, 6), cedarMat);
      pole.position.set(cosA * (outerRadius + 0.16), 0.97, sinA * (outerRadius + 0.16));

      const tieMat = new THREE.MeshStandardMaterial({
        color: cardinalColors[c],
        map: retroTex.cloth,
        roughness: 0.9,
        side: THREE.DoubleSide,
      });
      const cloth = add(new THREE.PlaneGeometry(0.42, 0.24), tieMat);
      cloth.position.set(
        cosA * (outerRadius + 0.32),
        1.68,
        sinA * (outerRadius + 0.32),
      );
      cloth.rotation.y = -a + Math.PI / 2;
    }

    // Central ancestral cairn + glowing spirit stone
    const centerCairn = add(new THREE.CylinderGeometry(0.46, 0.62, 0.42, 8), material);
    centerCairn.position.y = 0.21;
    const spiritCore = add(new THREE.OctahedronGeometry(0.28, 0), emberMat);
    spiritCore.position.y = 0.68;
  } else if (kind === 'obelisk') {
    // Petroglyph Monolith:
    // Tapered weathered grey basalt standing slab with mossy base rocks and
    // etched ochre/chalk ancestral petroglyph relief motifs.
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0xc5cfb8,
      map: retroTex.moss,
      roughness: 0.95,
      flatShading: true,
    });
    const glyphMat = new THREE.MeshStandardMaterial({
      color: 0xcfc1a5,
      map: retroTex.cloth,
      emissive: style.glow,
      emissiveIntensity: 0.28,
      roughness: 0.86,
    });
    const ochreGlyphMat = new THREE.MeshStandardMaterial({
      color: 0xa45e3c,
      map: retroTex.clay,
      emissive: 0x5c2912,
      emissiveIntensity: 0.18,
      roughness: 0.88,
    });

    // Stepped mossy boulder collar at base
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const rock = add(new THREE.DodecahedronGeometry(0.36, 0), i % 2 === 0 ? material : mossMat);
      rock.position.set(Math.cos(a) * 0.78, 0.2, Math.sin(a) * 0.78);
      rock.scale.set(1.15, 0.68, 0.9);
    }

    // Broad weathered basalt monolith slab
    const slab = add(
      new THREE.CylinderGeometry(0.46, 0.82, style.height * 0.84, 6),
      material,
    );
    slab.scale.set(1.18, 1, 0.62);
    slab.position.y = style.height * 0.42;

    const crown = add(new THREE.ConeGeometry(0.5, 0.82, 6), material);
    crown.scale.set(1.12, 1, 0.62);
    crown.position.y = style.height * 0.92;

    // Carved spiral, sun, and ancestral hunter petroglyph reliefs on front & back
    for (const side of [-1, 1]) {
      const zOff = side * 0.46;
      const sunRing = add(new THREE.TorusGeometry(0.24, 0.045, 5, 10), glyphMat);
      sunRing.position.set(0, style.height * 0.66, zOff);

      const sunCore = add(new THREE.SphereGeometry(0.08, 6, 5), ochreGlyphMat);
      sunCore.position.set(0, style.height * 0.66, zOff + side * 0.02);

      const spiralOuter = add(new THREE.TorusGeometry(0.21, 0.038, 5, 10), ochreGlyphMat);
      spiralOuter.position.set(0, style.height * 0.44, zOff + side * 0.04);

      const bar = add(new THREE.BoxGeometry(0.52, 0.07, 0.06), glyphMat);
      bar.position.set(0, style.height * 0.26, zOff + side * 0.06);
    }
  } else {
    // Carved Raven Spirit Idol
    const body = add(new THREE.DodecahedronGeometry(0.95, 0), material);
    body.position.y = style.height * 0.52;
    const wingL = add(new THREE.ConeGeometry(0.5, 1.9, 4), material);
    wingL.position.set(-1.05, style.height * 0.58, 0);
    wingL.rotation.z = Math.PI / 2.5;
    const wingR = add(new THREE.ConeGeometry(0.5, 1.9, 4), material);
    wingR.position.set(1.05, style.height * 0.58, 0);
    wingR.rotation.z = -Math.PI / 2.5;
  }

  const glow = add(new THREE.RingGeometry(1.45, 1.92, 24), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;

  // Invisible click hitbox sphere: guarantees raycast hits even on thin/complex geometry
  const hitboxGeo = new THREE.SphereGeometry(2.2, 8, 6);
  const hitboxMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const hitbox = new THREE.Mesh(hitboxGeo, hitboxMat);
  hitbox.userData = { kind: 'monument', monumentId: id };
  hitbox.frustumCulled = false;
  root.add(hitbox);

  // Stone Heads are the Ancients' great monuments — scale the carved body
  // up significantly so they read as landmarks (the ground glow ring stays put).
  if (kind === 'stone_head') {
    const STONE_HEAD_SCALE = 2.4;
    for (const child of root.children) {
      if (child === glow || child === hitbox || !(child instanceof THREE.Mesh)) continue;
      child.position.multiplyScalar(STONE_HEAD_SCALE);
      child.scale.multiplyScalar(STONE_HEAD_SCALE);
    }
  }

  return {
    root,
    clickables: [...root.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh)],
    glowMat,
  };
}

export function createWorshipSystem(
  scene: THREE.Scene,
  entities: LevelEntitiesData | null | undefined,
  sampleGroundY: (x: number, z: number) => number,
  isShaman: boolean,
): WorshipSystem {
  const group = new THREE.Group();
  group.name = 'Worship Monuments';
  group.renderOrder = 6;
  scene.add(group);

  let focusedId: string | null = null;
  let currentElapsed = 0;
  let monuments: MonumentState[] = [];
  const byId = new Map<string, MonumentState>();
  const byObject = new Map<THREE.Object3D, MonumentState>();
  const activeWorshipIds = new Set<string>();

  const disposeMonuments = () => {
    for (const m of monuments) {
      group.remove(m.root);
      m.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) obj.geometry.dispose();
      });
      m.root.children.forEach((obj) => {
        if (obj instanceof THREE.Mesh && obj.material !== m.glowMat) {
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((one) => one.dispose());
          else mat.dispose();
        }
      });
      m.glowMat.dispose();
    }
    monuments = [];
    byId.clear();
    byObject.clear();
  };

  const snapshot = (m: MonumentState): MonumentSnapshot => ({
    id: m.id,
    kind: m.kind,
    label: m.label,
    x: m.x,
    z: m.z,
    owner: m.owner,
    progress: m.progress,
    prayTime: m.prayTime,
    worshippers: m.worshippers,
    triggerCount: m.triggerCount,
    active: m.active,
    praying: m.praying,
    interrupted: m.interrupted,
    triggeredCount: m.triggeredCount,
    requiresShaman:
      m.kind === 'vault' || m.kind === 'obelisk' || m.kind === 'gargoyle',
    focused: focusedId === m.id,
    worshipRate: m.worshipRate,
    secondsRemaining: m.secondsRemaining,
  });

  const resetForMap = (nextEntities: LevelEntitiesData | null | undefined) => {
    disposeMonuments();
    focusedId = null;
    currentElapsed = 0;
    const triggers = nextEntities?.triggers ?? [];
    const discoveries = nextEntities?.discoveries ?? [];
    const stoneHeads = (nextEntities?.scenery ?? []).filter((s) => s.model === 9);
    triggers.forEach((trigger, index) => {
      let discovery: LevelMonumentDiscovery | null = null;
      let bestDistance = 1.6;
      for (const candidate of discoveries) {
        const d = Math.hypot(candidate.x - trigger.x, candidate.z - trigger.z);
        if (d < bestDistance) {
          bestDistance = d;
          discovery = candidate;
        }
      }
      const hasStoneHeadScenery = stoneHeads.some(
        (s) => Math.hypot(s.x - trigger.x, s.z - trigger.z) < 2.5,
      );
      const kind = classifyMonument(trigger, discovery, hasStoneHeadScenery);
      const style = MONUMENT_STYLES[kind];
      const id = `monument-${index}`;
      const visual = createMonumentVisual(kind, id, sampleGroundY(trigger.x, trigger.z));
      group.add(visual.root);
      const effectIndices = trigger.effectIndices.filter((value) => value > 0);
      const prayTime = Math.max(1, Math.round(trigger.prayTime || 32));
      const triggerCount = Math.max(1, Math.round(trigger.triggerCount || 1));
      const state: MonumentState = {
        id,
        kind,
        label: style.label,
        x: trigger.x,
        z: trigger.z,
        root: visual.root,
        clickables: visual.clickables,
        glowMat: visual.glowMat,
        trigger,
        discovery,
        effectIndices,
        radius: 8 + Math.max(1, trigger.cellRadius) * 6,
        prayTime,
        triggerCount,
        progress: 0,
        praying: false,
        worshippers: 0,
        owner: null,
        active: trigger.startInactive === 0,
        availableAt: trigger.startInactive ? prayTime : 0,
        interrupted: false,
        triggeredCount: 0,
        fallbackGranted: false,
        hypnotizedUntil: -1,
        lastInterferenceNotice: -999,
        temporaryRewards: [],
        worshipRate: 0,
        secondsRemaining: null,
        groundY: visual.root.position.y,
        sinkDepth: style.height,
        sinkOffset: 0,
        sinkTarget: 0,
      };
      for (const object of visual.clickables) byObject.set(object, state);
      monuments.push(state);
      byId.set(id, state);
    });
  };

  resetForMap(entities);

  const tryGrant = (
    m: MonumentState,
    context: WorshipUpdateContext,
    spellId: SpellId,
    temporary = false,
  ): boolean => {
    if (!context.grantSpellCharge(spellId)) return false;
    if (temporary) {
      m.temporaryRewards.push({
        spellId,
        revokeAt: context.elapsed + Math.min(60, Math.max(8, m.prayTime)),
      });
    }
    return true;
  };

  const completeMonument = (m: MonumentState, context: WorshipUpdateContext) => {
    m.progress = 0;
    // Followers keep worshipping until commanded to stop — the monument
    // drains, sinks into the earth, then rises again after its cooldown.
    m.owner = 1;
    m.triggeredCount += 1;
    m.active = false;
    m.sinkTarget = 1;
    m.fallbackGranted = false;
    const cooldown = Math.min(60, Math.max(2, m.trigger.inactiveTime || 2));
    m.availableAt = context.elapsed + cooldown;

    const primaryIndex = m.effectIndices[0] ?? 0;
    const primarySpell = spellForEffect(primaryIndex);

    if (m.kind === 'stone_head') {
      for (const index of [...m.effectIndices, 0]) {
        if (tryGrant(m, context, spellForEffect(index))) break;
      }
      context.onNotice(`${m.label} awakens: a single ${primarySpell.replace('_', ' ')} charge is granted.`);
      return;
    }

    if (m.kind === 'totem_pole') {
      context.onMapEvent?.(m.kind, primaryIndex, m.x, m.z);
      context.onNotice(`${m.label} triggers a change across the land!`);
      return;
    }

    if (m.kind === 'vault') {
      context.unlockSpellCharging(primarySpell);
      tryGrant(m, context, primarySpell);
      context.onNotice(`${m.label} unlocked: ${primarySpell.replace('_', ' ')} can now be charged permanently.`);
      return;
    }

    if (m.kind === 'obelisk') {
      const spell = context.shamanAlive
        ? HIGH_LEVEL_SPELLS[primaryIndex % HIGH_LEVEL_SPELLS.length]!
        : BLUE_FALLBACK_SPELLS[primaryIndex % BLUE_FALLBACK_SPELLS.length]!;
      tryGrant(m, context, spell);
      context.onNotice(
        context.shamanAlive
          ? `${m.label} channels a high-level ${spell.replace('_', ' ')} spell.`
          : `${m.label} falls back to the Blue tribe: ${spell.replace('_', ' ')} granted.`,
      );
      return;
    }

    const temporarySpell = primarySpell;
    if (tryGrant(m, context, temporarySpell, true)) {
      context.onNotice(
        `${m.label} lends a temporary ${temporarySpell.replace('_', ' ')} charge.`,
      );
    } else {
      context.onNotice(`${m.label} stirs, but all spell slots are already full.`);
    }
  };

  const update = (context: WorshipUpdateContext) => {
    currentElapsed = context.elapsed;
    const dt = Math.max(0, Math.min(0.1, context.dt));
    activeWorshipIds.clear();
    for (const m of monuments) {
      if (!m.active && context.elapsed >= m.availableAt) {
        m.active = true;
        m.progress = 0;
        m.interrupted = false;
        m.sinkTarget = 0;
      }

      for (let i = m.temporaryRewards.length - 1; i >= 0; i--) {
        const reward = m.temporaryRewards[i]!;
        if (context.elapsed >= reward.revokeAt) {
          context.revokeSpellCharge(reward.spellId);
          m.temporaryRewards.splice(i, 1);
        }
      }

      const hypnotized = context.elapsed < m.hypnotizedUntil;
      let hostile = 0;
      for (const enemy of context.enemyUnits) {
        if (Math.hypot(enemy.x - m.x, enemy.z - m.z) <= m.radius + 2) hostile++;
      }
      const interference = hostile > 0 || hypnotized;

      let friendly = 0;
      for (const follower of context.playerFollowers) {
        if (Math.hypot(follower.x - m.x, follower.z - m.z) <= m.radius) {
          friendly++;
          if (
            m.praying &&
            !interference &&
            m.active &&
            follower.id
          ) {
            activeWorshipIds.add(follower.id);
          }
        }
      }
      m.interrupted = interference && m.praying;
      if (m.interrupted) {
        m.progress = Math.max(
          0,
          m.progress - dt / Math.max(2, m.prayTime * 2),
        );
        if (
          m.kind === 'obelisk' &&
          !m.fallbackGranted &&
          context.elapsed - m.lastInterferenceNotice > 6
        ) {
          const fallback =
            BLUE_FALLBACK_SPELLS[
              (m.effectIndices[0] ?? 0) % BLUE_FALLBACK_SPELLS.length
            ]!;
          tryGrant(m, context, fallback);
          m.fallbackGranted = true;
          context.onNotice(
            `${m.label} prayer interrupted — the Blue tribe receives ${fallback.replace('_', ' ')} instead.`,
          );
        } else if (context.elapsed - m.lastInterferenceNotice > 6) {
          context.onNotice(
            hypnotized
              ? `${m.label} worship interrupted — enemy Convert has hypnotised your followers!`
              : `${m.label} worship interrupted by rival followers. Drive them away!`,
          );
        }
        if (context.elapsed - m.lastInterferenceNotice > 6) {
          m.lastInterferenceNotice = context.elapsed;
        }
        m.worshippers = 0;
        m.worshipRate = 0;
        m.secondsRemaining = null;
      } else {
        const prayingHere = m.praying ? friendly : 0;
        m.worshippers = prayingHere;
        if (m.active && prayingHere > 0) {
          // Full speed needs `triggerCount` worshippers; every missing
          // worshipper halves the rate. Extra worshippers add nothing.
          const required = Math.max(1, m.triggerCount);
          const w = Math.min(prayingHere, required);
          const rate = w >= required ? 1 : Math.pow(0.5, required - w);
          m.worshipRate = rate;
          m.progress += (dt * rate) / m.prayTime;
          m.secondsRemaining = Math.max(
            0,
            ((1 - m.progress) * m.prayTime) / rate,
          );
          if (m.progress >= 1) {
            m.secondsRemaining = null;
            completeMonument(m, context);
          }
        } else {
          // No one praying -> accumulated worship progress decays away.
          m.worshipRate = 0;
          m.secondsRemaining = null;
          m.progress = Math.max(
            0,
            m.progress - dt / Math.max(2, m.prayTime * 2),
          );
        }
      }

      // Drained monuments sink into the earth, then rise after cooldown.
      m.sinkOffset = THREE.MathUtils.damp(m.sinkOffset, m.sinkTarget, 1.6, dt);
      m.root.position.y = m.groundY - m.sinkOffset * m.sinkDepth;

      m.glowMat.opacity =
        0.16 +
        Math.min(0.34, m.progress * 0.34) +
        (m.praying ? 0.08 : 0);
      m.root.scale.setScalar(1 + Math.min(0.06, m.progress * 0.06));
    }
  };

  return {
    group,
    getClickableTargets: () => monuments.flatMap((m) => m.clickables),
    getMonumentByObject: (object) => {
      const id = object.userData?.monumentId as string | undefined;
      const m = id ? byId.get(id) : byObject.get(object);
      return m ? snapshot(m) : null;
    },
    startPraying: (id) => {
      const m = byId.get(id);
      if (!m) return false;
      if (
        !isShaman &&
        (m.kind === 'vault' || m.kind === 'obelisk' || m.kind === 'gargoyle')
      ) {
        return false;
      }
      if (!m.active) return false;
      m.praying = !m.praying;
      return true;
    },
    focussedMonumentId: (id) => {
      focusedId = id;
    },
    hypnotizeNear: (x, z, radius, duration) => {
      let affected = 0;
      for (const m of monuments) {
        if (Math.hypot(m.x - x, m.z - z) <= radius + m.radius) {
          m.hypnotizedUntil = Math.max(
            m.hypnotizedUntil,
            currentElapsed + Math.max(1, duration),
          );
          affected++;
        }
      }
      return affected;
    },
    update,
    getSnapshots: () => monuments.map(snapshot),
    getPrayingFollowerIds: () => activeWorshipIds,
    resetForMap,
    dispose: () => {
      disposeMonuments();
      scene.remove(group);
    },
  };
}
