import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { SpellId } from '../game/constants';
import {
  formatSpellHotkeyLabel,
  getSpellDisplayName,
  loadSpellHotkeys,
  ORDERED_SPELL_HOTKEY_IDS,
  resetSpellHotkeys,
  setSingleSpellHotkey,
  SpellHotkeyMap,
  subscribeSpellHotkeys,
} from '../game/spellHotkeys';

interface SpellHotkeyEditorProps {
  compact?: boolean;
}

export function SpellHotkeyEditor({ compact = false }: SpellHotkeyEditorProps) {
  const [hotkeys, setHotkeys] = useState<SpellHotkeyMap>(() =>
    loadSpellHotkeys(),
  );
  const [capturingSpell, setCapturingSpell] = useState<SpellId | null>(null);

  useEffect(() => subscribeSpellHotkeys(setHotkeys), []);

  useEffect(() => {
    if (!capturingSpell) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setCapturingSpell(null);
        return;
      }
      if (
        e.key === 'Control' ||
        e.key === 'Shift' ||
        e.key === 'Alt' ||
        e.key === 'Meta'
      ) {
        return;
      }
      const updated = setSingleSpellHotkey(capturingSpell, e.key);
      setHotkeys(updated);
      setCapturingSpell(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingSpell]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3
            className={`font-display font-bold tracking-wide text-[#f6c959] ${
              compact ? 'text-xs' : 'text-sm'
            }`}
          >
            Shaman Spell Hotkeys
          </h3>
          <p className="text-[10px] text-[#9ab0c4]">
            Click a spell, then press any key (1–9 groups, M/K chat)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCapturingSpell(null);
            setHotkeys(resetSpellHotkeys());
          }}
          title="Reset spell hotkeys to default"
          className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#152436] px-2 py-1 text-[10px] font-medium text-[#d4e2f0] transition-colors hover:border-[#f6c959]/50 hover:text-white cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <div
        className={`grid gap-1.5 ${
          compact ? 'grid-cols-2 max-h-44 overflow-y-auto pr-0.5' : 'grid-cols-2 sm:grid-cols-3'
        }`}
      >
        {ORDERED_SPELL_HOTKEY_IDS.map((spellId) => {
          const isCapturing = capturingSpell === spellId;
          return (
            <button
              key={spellId}
              type="button"
              onClick={() =>
                setCapturingSpell(isCapturing ? null : spellId)
              }
              className={`flex items-center justify-between gap-1.5 rounded border px-2 py-1.5 text-left transition-colors cursor-pointer ${
                isCapturing
                  ? 'border-[#f6c959] bg-[#2a2414] text-[#fff2c2]'
                  : 'border-white/10 bg-[#111c2c] text-[#dde8f2] hover:border-[#f6c959]/45 hover:bg-[#18273b]'
              }`}
            >
              <span className="truncate text-[11px] font-medium">
                {getSpellDisplayName(spellId)}
              </span>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 font-mono-data text-[10px] font-bold ${
                  isCapturing
                    ? 'bg-[#f6c959] text-[#10141c]'
                    : 'bg-[#0a111a] text-[#f6c959] border border-[#f6c959]/30'
                }`}
              >
                {isCapturing ? '...' : formatSpellHotkeyLabel(hotkeys[spellId])}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
