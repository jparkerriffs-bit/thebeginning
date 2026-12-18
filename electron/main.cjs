const { app, BrowserWindow, Menu, shell } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');

const APP_TITLE = 'Populous: Reincarnated';
const PREFERRED_PORT = 41731;
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const ICON_PATH = fs.existsSync(path.join(DIST_DIR, 'assets', 'app-icon.png'))
  ? path.join(DIST_DIR, 'assets', 'app-icon.png')
  : path.resolve(__dirname, '..', 'public', 'assets', 'app-icon.png');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.dat': 'application/octet-stream',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
};

let mainWindow = null;
let staticServer = null;

function isAuthPopupUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'accounts.google.com' ||
      host.endsWith('.firebaseapp.com') ||
      host.endsWith('.web.app') ||
      host.endsWith('.google.com')
    );
  } catch {
    return false;
  }
}

function startStaticServer() {
  const distRoot = path.resolve(DIST_DIR);

  const server = http.createServer((req, res) => {
    const reqUrl = req.url || '/';
    let pathname = '/';
    try {
      pathname = decodeURIComponent(reqUrl.split('?')[0]);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const candidate = path.resolve(distRoot, relative);
    const safeCandidate =
      candidate === distRoot || candidate.startsWith(distRoot + path.sep)
        ? candidate
        : path.join(distRoot, 'index.html');

    let targetFile = safeCandidate;
    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      const ext = path.extname(pathname);
      if (ext && ext !== '.html') {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      targetFile = path.join(distRoot, 'index.html');
    }

    const ext = path.extname(targetFile).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400',
    });

    const stream = fs.createReadStream(targetFile);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500);
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });

  return new Promise((resolve, reject) => {
    const listenOnPort = (port) => {
      server.once('error', (err) => {
        if (err && err.code === 'EADDRINUSE' && port !== 0) {
          listenOnPort(0);
          return;
        }
        reject(err);
      });
      server.listen(port, '127.0.0.1', () => {
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : port;
        staticServer = server;
        resolve(`http://localhost:${boundPort}`);
      });
    };

    listenOnPort(PREFERRED_PORT);
  });
}

function createMainWindow(startUrl) {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    title: APP_TITLE,
    width: 1366,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#060b14',
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (
      input.type === 'keyDown' &&
      (input.key === 'F11' || (input.alt && input.key === 'Enter'))
    ) {
      event.preventDefault();
      if (mainWindow) {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      }
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAuthPopupUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          autoHideMenuBar: true,
          backgroundColor: '#060b14',
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(startUrl);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      const startUrl = await startStaticServer();
      createMainWindow(startUrl);
    } catch (err) {
      console.error('Failed to launch desktop server:', err);
      app.quit();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    if (staticServer) {
      staticServer.close();
      staticServer = null;
    }
  });
}
