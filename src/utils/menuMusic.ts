const MENU_MUSIC_SRC = '/assets/audio/launch_screen_theme.mp3';
const MENU_MUSIC_VOLUME = 0.28;

let audio: HTMLAudioElement | null = null;
let desiredOn = false;
let gestureResumeArmed = false;

function tryPlay(): void {
  if (!audio || !desiredOn) return;
  void audio.play().catch(() => armGestureResume());
}

function armGestureResume(): void {
  if (gestureResumeArmed || typeof window === 'undefined') return;
  gestureResumeArmed = true;
  const resume = () => {
    gestureResumeArmed = false;
    window.removeEventListener('pointerdown', resume);
    window.removeEventListener('keydown', resume);
    tryPlay();
  };
  window.addEventListener('pointerdown', resume);
  window.addEventListener('keydown', resume);
}

/**
 * Module-level menu theme music so it survives screen transitions
 * (e.g. Main Menu -> Campaign Hub) without restarting or going silent.
 */
export function setMenuMusicEnabled(on: boolean): void {
  desiredOn = on;
  if (!on) {
    audio?.pause();
    return;
  }
  if (typeof window === 'undefined') return;
  if (!audio) {
    audio = new Audio(MENU_MUSIC_SRC);
    audio.loop = true;
    audio.volume = MENU_MUSIC_VOLUME;
  }
  tryPlay();
}

/** Temporarily silence without clearing the desired state (Exit flow). */
export function pauseMenuMusic(): void {
  audio?.pause();
}

/** Resume playback if the user still wants menu music enabled. */
export function resumeMenuMusic(): void {
  tryPlay();
}
