export type ResolutionPreset = 'high' | 'middle' | 'low';

export interface ResolutionPresetInfo {
  id: ResolutionPreset;
  label: string;
  shortDesc: string;
  shadowsEnabled: boolean;
}

export const RESOLUTION_PRESETS: ReadonlyArray<ResolutionPresetInfo> = [
  {
    id: 'high',
    label: 'High',
    shortDesc: 'Full native Ultra HD sharpness & dynamic shadows',
    shadowsEnabled: true,
  },
  {
    id: 'middle',
    label: 'Middle',
    shortDesc: 'Balanced resolution & smooth frame rate',
    shadowsEnabled: true,
  },
  {
    id: 'low',
    label: 'Low',
    shortDesc: 'Performance render scale for laptops & older GPUs',
    shadowsEnabled: false,
  },
];

const STORAGE_KEY = 'populous_resolution_preset_v1';
const CHANGE_EVENT = 'populous:resolution-preset-changed';

function isValidPreset(value: unknown): value is ResolutionPreset {
  return value === 'high' || value === 'middle' || value === 'low';
}

export function getResolutionPreset(): ResolutionPreset {
  if (typeof window === 'undefined') {
    return 'high';
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (isValidPreset(raw)) {
      return raw;
    }
  } catch {
    // Ignore storage read errors in restricted contexts
  }
  return 'high';
}

export function setResolutionPreset(preset: ResolutionPreset): void {
  if (!isValidPreset(preset) || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, preset);
  } catch {
    // Ignore storage write errors
  }
  window.dispatchEvent(
    new CustomEvent<ResolutionPreset>(CHANGE_EVENT, { detail: preset }),
  );
}

export function subscribeResolutionPreset(
  listener: (preset: ResolutionPreset) => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const onCustom = (event: Event) => {
    const detail = (event as CustomEvent<ResolutionPreset>).detail;
    if (isValidPreset(detail)) {
      listener(detail);
    }
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY && isValidPreset(event.newValue)) {
      listener(event.newValue);
    }
  };
  window.addEventListener(CHANGE_EVENT, onCustom);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onCustom);
    window.removeEventListener('storage', onStorage);
  };
}

export function resolveEffectivePixelRatio(
  preset: ResolutionPreset,
  isSoftwareGl: boolean,
): number {
  const nativeDpr =
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

  if (preset === 'low') {
    return isSoftwareGl ? 0.6 : 0.68;
  }
  if (preset === 'middle') {
    return isSoftwareGl ? 0.85 : Math.min(nativeDpr, 1.15);
  }
  return isSoftwareGl ? 1 : Math.min(nativeDpr, 2);
}

export function shouldEnableShadows(
  preset: ResolutionPreset,
  isSoftwareGl: boolean,
): boolean {
  if (isSoftwareGl) {
    return false;
  }
  return preset !== 'low';
}
