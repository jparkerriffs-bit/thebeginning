/**
 * Switches the application into FullScreen mode and keeps it FullScreen from
 * then on. In the packaged Electron desktop app, invokes the authenticated
 * localhost Electron window endpoint (`mainWin.setFullScreen(true)`) so
 * Windows enters true borderless fullscreen without browser Escape banners.
 * Falls back cleanly to the standard Web Fullscreen API in web browsers.
 */
export async function enterGameFullScreen(): Promise<void> {
  if (typeof window === 'undefined') return;

  const isLocalHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (isLocalHost) {
    try {
      const res = await fetch('/__window_fullscreen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullscreen: true }),
      });
      if (res.ok) return;
    } catch {
      // Not running inside Electron -> fall back to browser Fullscreen API
    }
  }

  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Ignore browser gesture restrictions if called outside a click event
  }
}

/**
 * Exits the desktop Electron application cleanly via the authenticated
 * localhost `/__window_quit` endpoint, or exits fullscreen / closes the tab in a browser.
 */
export async function exitGameApplication(): Promise<void> {
  if (typeof window === 'undefined') return;

  const isLocalHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (isLocalHost) {
    try {
      const res = await fetch('/__window_quit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (res.ok) return;
    } catch {
      // Not running inside Electron -> fall back to browser exit
    }
  }

  try {
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore fullscreen exit errors
  }

  try {
    window.close();
  } catch {
    // Browsers may block script-initiated close on user-opened tabs
  }
}
