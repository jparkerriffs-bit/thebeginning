import { useEffect, useState } from 'react';
import { Monitor } from 'lucide-react';
import {
  getResolutionPreset,
  RESOLUTION_PRESETS,
  type ResolutionPreset,
  setResolutionPreset,
  subscribeResolutionPreset,
} from '../game/graphicsQuality';

interface ResolutionSelectorProps {
  compact?: boolean;
}

export function ResolutionSelector({ compact = false }: ResolutionSelectorProps) {
  const [preset, setPreset] = useState<ResolutionPreset>(() =>
    getResolutionPreset(),
  );

  useEffect(() => {
    return subscribeResolutionPreset(setPreset);
  }, []);

  const activeInfo =
    RESOLUTION_PRESETS.find((item) => item.id === preset) ??
    RESOLUTION_PRESETS[0];

  const handleSelect = (next: ResolutionPreset) => {
    setPreset(next);
    setResolutionPreset(next);
  };

  if (compact) {
    return (
      <div className="rounded-lg px-3 py-2">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#e4edf5]">
          <span className="inline-flex items-center gap-2">
            <Monitor className="h-4 w-4 text-[#9fb5c9]" aria-hidden="true" />
            <span>Resolution</span>
          </span>
          <span className="font-mono text-[10px] text-[#f6c959]">
            {activeInfo.label}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Graphics resolution"
          className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#091019] p-1"
        >
          {RESOLUTION_PRESETS.map((option) => {
            const selected = option.id === preset;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => handleSelect(option.id)}
                className={`cursor-pointer rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                  selected
                    ? 'bg-[#f6c959] text-[#10141c]'
                    : 'text-[#a8bacd] hover:bg-white/8 hover:text-white'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[10px] leading-snug text-[#8fa3b8]">
          {activeInfo.shortDesc}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-white/12 bg-[#111c2c] px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2.5 text-sm font-medium text-[#eef4fa]">
          <Monitor className="h-4 w-4 text-[#f6c959]" aria-hidden="true" />
          <span>Resolution Quality</span>
        </span>
        <span className="text-xs text-[#9cb0c7]">{activeInfo.shortDesc}</span>
      </div>
      <div
        role="radiogroup"
        aria-label="Resolution Quality"
        className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-[#0a121d] p-1"
      >
        {RESOLUTION_PRESETS.map((option) => {
          const selected = option.id === preset;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => handleSelect(option.id)}
              className={`min-h-[38px] cursor-pointer rounded-md px-3 py-1.5 text-xs font-bold tracking-wide transition-colors ${
                selected
                  ? 'bg-gradient-to-b from-[#f3cb60] to-[#c7952d] text-[#10141c] shadow-sm'
                  : 'text-[#b5c4d6] hover:bg-white/8 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
