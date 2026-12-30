import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        // Firebase signInWithPopup requires COOP: same-origin-allow-popups on the
        // app page so the auth popup can report credentials back to the opener.
        name: 'firebase-oauth-coop',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            res.setHeader(
              'Cross-Origin-Opener-Policy',
              'same-origin-allow-popups',
            );
            const url = req.url ?? '';
            if (url.startsWith('/downloads/')) {
              res.setHeader('Content-Type', 'application/octet-stream');
              res.setHeader(
                'Content-Disposition',
                'attachment; filename="Populous-The-Gods-Are-Watching-Setup.exe"',
              );
              res.setHeader('Cache-Control', 'no-store');
              res.setHeader('X-Content-Type-Options', 'nosniff');
            } else if (
              url.startsWith('/assets/') ||
              url.startsWith('/spellpanel/') ||
              url.startsWith('/src/assets/images/')
            ) {
              res.setHeader('Cache-Control', 'public, max-age=3600');
            }
            next();
          });
        },
        configurePreviewServer(server) {
          server.middlewares.use((req, res, next) => {
            res.setHeader(
              'Cross-Origin-Opener-Policy',
              'same-origin-allow-popups',
            );
            const url = req.url ?? '';
            if (url.startsWith('/downloads/')) {
              res.setHeader('Content-Type', 'application/octet-stream');
              res.setHeader(
                'Content-Disposition',
                'attachment; filename="Populous-The-Gods-Are-Watching-Setup.exe"',
              );
              res.setHeader('Cache-Control', 'no-store');
              res.setHeader('X-Content-Type-Options', 'nosniff');
            } else if (
              url.startsWith('/assets/') ||
              url.startsWith('/spellpanel/') ||
              url.startsWith('/src/assets/images/')
            ) {
              res.setHeader('Cache-Control', 'public, max-age=3600');
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
