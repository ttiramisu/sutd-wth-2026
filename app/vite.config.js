// ============================================================
// HOMUNCULUS CONTROL ROOM — Vite configuration
// ============================================================
// The MediaPipe WASM runtime and the pose model are vendored under
// public/vendor/ and public/models/ by scripts (see
// scripts/sync-mediapipe.sh, run automatically on postinstall), so
// the app works fully offline — no CDN between your body and the
// puppet.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 2000,
  },
});
