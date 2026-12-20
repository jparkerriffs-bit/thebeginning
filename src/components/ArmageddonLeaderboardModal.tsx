import React, { useEffect, useState } from 'react';
import { Flame, Shield, Swords, Timer, Trophy, Users, X } from 'lucide-react';
import {
  formatArmageddonSeedCode,
  formatSpeedrunTime,
  getDailyArmageddonDateKey,
  getDailyArmageddonSeed,
} from '../game/armageddonChallenge';
import {
  ArmageddonLeaderboardEntry,
  subscribeDailyArmageddonLeaderboard,
} from '../services/armageddonLeaderboardService';

interface ArmageddonLeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  currentUid?: string | null;
  dateKey?: string;
  onJoinHut6?: () => void;
}

export const ArmageddonLeaderboardModal: React.FC<ArmageddonLeaderboardModalProps> = ({
  open,
  onClose,
  currentUid = null,
  dateKey: propDateKey,
  onJoinHut6,
}) => {
  const dateKey = propDateKey ?? getDailyArmageddonDateKey();
  const seedCode = formatArmageddonSeedCode(getDailyArmageddonSeed(dateKey));
  const [entries, setEntries] = useState<ArmageddonLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    const unsub = subscribeDailyArmageddonLeaderboard(
      dateKey,
      (list) => {
        setEntries(list);
        setLoading(false);
      },
      (err) => {
        setError(err.message || 'Unable to load daily leaderboard.');
        setLoading(false);
      },
    );
    return () => unsub();
  }, [open, dateKey]);

  if (!open) return null;

  const personalIndex = currentUid
    ? entries.findIndex((e) => e.uid === currentUid)
    : -1;
  const personalEntry = personalIndex >= 0 ? entries[personalIndex] : null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl rounded-xl border border-amber-500/45 bg-gradient-to-b from-[#1a100c] via-[#120b09] to-[#0a0706] text-stone-100 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Ember Header */}
        <div className="flex items-start justify-between gap-3 border-b border-amber-500/25 bg-gradient-to-r from-red-950/75 via-amber-950/45 to-stone-950/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-amber-400/50 bg-gradient-to-br from-amber-500/30 to-red-700/40 text-amber-300 shadow-inner">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-wide text-amber-200 uppercase">
                  Hut 6 · Armageddon Daily Leaderboard
                </h2>
                <span className="rounded border border-red-400/45 bg-red-950/70 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-red-200">
                  {seedCode}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-stone-300/85">
                UTC {dateKey} · 10:00 Cap · Topple the Elder Shaman&apos;s Temple &amp; wipe out the Boss Tribe fastest
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-700/80 bg-stone-900/70 p-1.5 text-stone-400 hover:border-amber-500/50 hover:text-amber-200 transition"
            aria-label="Close Armageddon Leaderboard"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Challenge Parameters Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-stone-800/80 bg-stone-950/60 px-5 py-2.5 text-[11px]">
          <div className="flex items-center gap-2 text-amber-200/90">
            <Timer className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>Identical Daily Seed &amp; Waves</span>
          </div>
          <div className="flex items-center gap-2 text-red-200/90">
            <Flame className="h-3.5 w-3.5 text-red-400 shrink-0" />
            <span>Elder Shaman Boss + Temple</span>
          </div>
          <div className="flex items-center gap-2 text-sky-200/90">
            <Users className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <span>1–8 Player Co-op Squads</span>
          </div>
        </div>

        {/* Personal Best Banner */}
        {personalEntry && (
          <div className="flex items-center justify-between border-b border-amber-500/25 bg-amber-950/30 px-5 py-2 text-xs">
            <span className="text-amber-200 font-semibold">
              Your Daily Best: #{personalIndex + 1} · {formatSpeedrunTime(personalEntry.clearTimeMs)}
            </span>
            <span className="text-stone-300">
              {personalEntry.squadSize}P · {personalEntry.wavesCleared} Waves · {personalEntry.parriesCount} Parries
            </span>
          </div>
        )}

        {/* Leaderboard Rows */}
        <div className="max-h-[380px] overflow-y-auto px-5 py-3">
          {loading ? (
            <div className="py-12 text-center text-xs text-stone-400">
              Loading today&apos;s Armageddon speedrun times…
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-500/35 bg-red-950/35 px-4 py-4 text-center text-xs text-red-200">
              {error}
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center">
              <Swords className="mx-auto mb-2 h-7 w-7 text-amber-400/70" />
              <p className="text-sm font-semibold text-amber-100">
                No tribes have conquered today&apos;s seed ({seedCode}) yet!
              </p>
              <p className="mt-1 text-xs text-stone-400">
                Enter Hut 6, survive the waves, topple the Elder Shaman&apos;s Temple, and claim #1.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-stone-800 text-[10px] uppercase tracking-wider text-stone-400">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Shaman</th>
                  <th className="py-2 pr-2 text-right">Clear Time</th>
                  <th className="py-2 px-2 text-center">Squad</th>
                  <th className="py-2 px-2 text-center">Waves</th>
                  <th className="py-2 pl-2 text-right">Parries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/70">
                {entries.slice(0, 25).map((entry, idx) => {
                  const isMe = currentUid && entry.uid === currentUid;
                  const rankBadgeColor =
                    idx === 0
                      ? 'text-amber-300 font-bold'
                      : idx === 1
                        ? 'text-stone-200 font-bold'
                        : idx === 2
                          ? 'text-orange-300 font-bold'
                          : 'text-stone-400';
                  return (
                    <tr
                      key={entry.id}
                      className={
                        isMe
                          ? 'bg-amber-500/15 text-amber-100'
                          : 'hover:bg-stone-900/60 text-stone-200'
                      }
                    >
                      <td className={`py-2.5 pr-2 font-mono ${rankBadgeColor}`}>
                        #{idx + 1}
                      </td>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-1.5">
                          {entry.clanTag && (
                            <span className="rounded bg-amber-950/80 border border-amber-500/35 px-1 py-0.5 text-[10px] font-mono text-amber-300">
                              [{entry.clanTag}]
                            </span>
                          )}
                          <span className="font-semibold">{entry.displayName}</span>
                          <span className="text-[10px] text-stone-400">
                            · {entry.rank}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-2 text-right font-mono font-bold text-amber-300">
                        {formatSpeedrunTime(entry.clearTimeMs)}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono text-sky-300">
                        {entry.squadSize}P
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono text-red-300">
                        {entry.wavesCleared}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-emerald-300">
                        <span className="inline-flex items-center gap-1">
                          <Shield className="h-3 w-3 opacity-75" />
                          {entry.parriesCount}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-stone-800/90 bg-stone-950/90 px-5 py-3">
          <span className="text-[11px] text-stone-400">
            Resets daily at 00:00 UTC · Best personal time per day
          </span>
          <div className="flex items-center gap-2">
            {onJoinHut6 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJoinHut6();
                }}
                className="rounded-lg border border-amber-400/60 bg-gradient-to-r from-red-700 to-amber-600 px-3.5 py-1.5 text-xs font-bold text-white shadow hover:brightness-110 transition"
              >
                Enter Hut 6 Challenge
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-700 bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-stone-200 hover:bg-stone-800 transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
