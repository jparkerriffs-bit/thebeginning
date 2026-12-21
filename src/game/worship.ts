import * as THREE from 'three';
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
}

export interface WorshipUpdateContext {
  dt: number;
  elapsed: number;
  /** Outdoor followers belonging to the local (blue) tribe. */
  playerFollowers: Array<{ x: number; z: number }>;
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
}

const MONUMENT_STYLES: Record<
  MonumentKind,
  { label: string; color: number; glow: number; height: number }
> = {
  stone_head: {
    label: 'Stone Head',
    color: 0x8f9a8d,
    glow: 0x86efac,
    height: 2.8,
  },
  totem_pole: {
    label: 'Totem Pole',
    color: 0x9a6338,
    glow: 0xfbbf24,
    height: 3.8,
  },
  vault: {
    label: 'Ancient Vault',
    color: 0x6d7280,
    glow: 0x93c5fd,
    height: 1.7,
  },
  obelisk: {
    label: 'Obelisk',
    color: 0x7c6ca8,
    glow: 0xc4b5fd,
    height: 4.8,
  },
  gargoyle: {
    label: 'Gargoyle',
    color: 0x59606a,
    glow: 0xfca5a5,
    height: 3.2,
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
): MonumentKind {
  if (trigger.triggerType === 5) return 'obelisk';
  if (trigger.triggerType === 3) return 'vault';
  if (trigger.triggerType === 2) return 'gargoyle';
  if (discovery?.discoveryType === 11) return 'stone_head';
  if (discovery?.discoveryType === 2) return 'gargoyle';
  if (discovery?.discoveryType === 6) return 'vault';
  if (trigger.triggerType === 4) return 'obelisk';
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

  const material = new THREE.MeshStandardMaterial({
    color: style.color,
    roughness: 0.86,
    metalness: 0.04,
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
    root.add(mesh);
    return mesh;
  };

  if (kind === 'stone_head') {
    const head = add(new THREE.DodecahedronGeometry(1.25, 0), material);
    head.position.y = style.height * 0.55;
    head.scale.set(1, 1.05, 0.82);
    const brow = add(new THREE.BoxGeometry(1.7, 0.3, 0.45), material);
    brow.position.set(0, style.height * 0.62, 1.0);
    const base = add(new THREE.CylinderGeometry(1.15, 1.35, 0.55, 8), material);
    base.position.y = 0.28;
  } else if (kind === 'totem_pole') {
    for (let i = 0; i < 4; i++) {
      const segment = add(
        new THREE.CylinderGeometry(0.52 - i * 0.04, 0.6 - i * 0.04, 0.92, 7),
        material,
      );
      segment.position.y = 0.5 + i * 0.92;
      segment.rotation.y = i * 0.35;
    }
    const wings = add(new THREE.BoxGeometry(2.2, 0.25, 0.35), material);
    wings.position.y = style.height * 0.78;
  } else if (kind === 'vault') {
    const chest = add(new THREE.BoxGeometry(2.4, 1.1, 1.5), material);
    chest.position.y = 0.62;
    const lid = add(new THREE.CylinderGeometry(0.78, 0.78, 2.4, 10, 1, false, 0, Math.PI), material);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 1.16;
  } else if (kind === 'obelisk') {
    const shaft = add(new THREE.CylinderGeometry(0.34, 0.72, style.height * 0.86, 4), material);
    shaft.position.y = style.height * 0.43;
    shaft.rotation.y = Math.PI / 4;
    const cap = add(new THREE.ConeGeometry(0.52, 0.75, 4), material);
    cap.position.y = style.height * 0.92;
    cap.rotation.y = Math.PI / 4;
  } else {
    const body = add(new THREE.DodecahedronGeometry(0.95, 0), material);
    body.position.y = style.height * 0.52;
    const wingL = add(new THREE.ConeGeometry(0.5, 1.9, 4), material);
    wingL.position.set(-1.05, style.height * 0.58, 0);
    wingL.rotation.z = Math.PI / 2.5;
    const wingR = add(new THREE.ConeGeometry(0.5, 1.9, 4), material);
    wingR.position.set(1.05, style.height * 0.58, 0);
    wingR.rotation.z = -Math.PI / 2.5;
  }

  const glow = add(new THREE.RingGeometry(1.35, 1.8, 24), glowMat);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;

  return {
    root,
    clickables: root.children.filter((child): child is THREE.Mesh => child instanceof THREE.Mesh),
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
  scene.add(group);

  let focusedId: string | null = null;
  let currentElapsed = 0;
  let monuments: MonumentState[] = [];
  const byId = new Map<string, MonumentState>();
  const byObject = new Map<THREE.Object3D, MonumentState>();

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
  });

  const resetForMap = (nextEntities: LevelEntitiesData | null | undefined) => {
    disposeMonuments();
    focusedId = null;
    currentElapsed = 0;
    const triggers = nextEntities?.triggers ?? [];
    const discoveries = nextEntities?.discoveries ?? [];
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
      const kind = classifyMonument(trigger, discovery);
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
    m.praying = false;
    m.worshippers = 0;
    m.owner = 1;
    m.triggeredCount += 1;
    m.active = false;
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
    for (const m of monuments) {
      if (!m.active && !m.praying && context.elapsed >= m.availableAt) {
        m.active = true;
        m.progress = 0;
        m.interrupted = false;
      }

      for (let i = m.temporaryRewards.length - 1; i >= 0; i--) {
        const reward = m.temporaryRewards[i]!;
        if (context.elapsed >= reward.revokeAt) {
          context.revokeSpellCharge(reward.spellId);
          m.temporaryRewards.splice(i, 1);
        }
      }

      let friendly = 0;
      for (const follower of context.playerFollowers) {
        if (Math.hypot(follower.x - m.x, follower.z - m.z) <= m.radius) friendly++;
      }
      let hostile = 0;
      for (const enemy of context.enemyUnits) {
        if (Math.hypot(enemy.x - m.x, enemy.z - m.z) <= m.radius + 2) hostile++;
      }

      const hypnotized = context.elapsed < m.hypnotizedUntil;
      const interference = hostile > 0 || hypnotized;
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
      } else if (m.praying && m.active && friendly > 0) {
        m.worshippers = Math.min(m.triggerCount, friendly);
        m.progress +=
          (dt * m.worshippers) / (m.prayTime * m.triggerCount);
        if (m.progress >= 1) completeMonument(m, context);
      } else if (m.praying && !interference) {
        m.worshippers = 0;
        m.progress = Math.max(
          0,
          m.progress - dt / Math.max(2, m.prayTime * 2),
        );
      } else {
        m.worshippers = 0;
      }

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
    resetForMap,
    dispose: () => {
      disposeMonuments();
      scene.remove(group);
    },
  };
}
