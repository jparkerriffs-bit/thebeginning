import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface IntroVideoScreenProps {
  onComplete: () => void;
}

const INTRO_VIDEO_SRC = '/assets/aistudio/GodsAreWatching_7e5b87d1.mp4';

export function IntroVideoScreen({ onComplete }: IntroVideoScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const finishedRef = useRef(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [needsSoundClick, setNeedsSoundClick] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const finishIntro = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const video = videoRef.current;
    if (video) {
      video.pause();
    }
    setFadingOut(true);
    window.setTimeout(() => {
      onComplete();
    }, 260);
  }, [onComplete]);

  // Attempt unmuted autoplay first; gracefully fall back to muted autoplay if browser blocks sound.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    const startPlayback = async () => {
      try {
        video.muted = false;
        video.volume = 0.85;
        await video.play();
        if (!cancelled) {
          setIsMuted(false);
          setNeedsSoundClick(false);
          setIsPlaying(true);
        }
      } catch {
        if (cancelled) return;
        try {
          video.muted = true;
          await video.play();
          if (!cancelled) {
            setIsMuted(true);
            setNeedsSoundClick(true);
            setIsPlaying(true);
          }
        } catch {
          if (!cancelled) {
            setIsMuted(true);
            setNeedsSoundClick(true);
            setIsPlaying(false);
          }
        }
      }
    };

    void startPlayback();
    return () => {
      cancelled = true;
    };
  }, []);

  // Spacebar (or Escape) skips directly into the Game Main Menu.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [finishIntro]);

  const handleToggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    if (!nextMuted) {
      video.volume = 0.85;
    }
    if (video.paused) {
      void video.play().then(() => setIsPlaying(true)).catch(() => {});
    }
    setIsMuted(nextMuted);
    setNeedsSoundClick(false);
  }, []);

  const handleSurfaceClick = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.muted) {
      video.muted = false;
      video.volume = 0.85;
      void video.play().then(() => {
        setIsPlaying(true);
        setIsMuted(false);
        setNeedsSoundClick(false);
      }).catch(() => {});
    }
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black transition-opacity duration-300 ${
        fadingOut ? 'opacity-0' : 'opacity-100'
      }`}
      onClick={handleSurfaceClick}
      role="region"
      aria-label="Opening cinematic"
    >
      <video
        ref={videoRef}
        src={INTRO_VIDEO_SRC}
        playsInline
        preload="auto"
        onEnded={finishIntro}
        onError={finishIntro}
        className="h-full w-full object-contain bg-black"
      />

      {/* Subtle bottom vignette so controls remain legible over bright frames */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
      />

      {/* Tap-to-start fallback only if browser blocked even muted autoplay */}
      {!isPlaying && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleSurfaceClick();
          }}
          className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-black/50 text-center"
        >
          <span className="rounded-lg border border-[#f6c959]/50 bg-[#0b1018]/90 px-6 py-3 font-display text-sm font-semibold tracking-[0.14em] uppercase text-[#f6e4b4] backdrop-blur-sm transition-colors hover:border-[#f6c959] hover:text-white">
            Click to Play Intro
          </span>
        </button>
      )}

      {/* Bottom control bar: sound toggle + Press Space to Skip */}
      <div className="fixed inset-x-0 bottom-6 z-20 flex items-center justify-between px-6 sm:px-10">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleMute();
          }}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-black/60 px-3.5 py-2 text-xs font-medium text-[#e7e2d5] backdrop-blur-sm transition-colors hover:border-[#f6c959]/60 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c959]"
          aria-label={isMuted ? 'Unmute intro audio' : 'Mute intro audio'}
        >
          {isMuted ? (
            <VolumeX className="h-4 w-4 text-[#f6c959]" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4 text-[#f6c959]" aria-hidden="true" />
          )}
          <span className="whitespace-nowrap">
            {needsSoundClick ? 'Click for Sound' : isMuted ? 'Sound Off' : 'Sound On'}
          </span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            finishIntro();
          }}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2.5 rounded-lg border border-white/15 bg-black/60 px-4 py-2 text-xs font-medium tracking-wide text-[#ece6d8] backdrop-blur-sm transition-colors hover:border-[#f6c959]/70 hover:bg-black/80 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c959]"
        >
          <span className="whitespace-nowrap text-[#c4bfb0]">Press</span>
          <kbd className="rounded border border-[#f6c959]/45 bg-[#151821] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-[#f6d98a]">
            SPACE
          </kbd>
          <span className="whitespace-nowrap font-semibold text-[#f5efe0]">
            to Skip
          </span>
        </button>
      </div>
    </div>
  );
}
