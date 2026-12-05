
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url));
let appVersion = '1.0.0';
try {
  const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
  if (pkg?.version) appVersion = pkg.version;
} catch (_) {}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  envPrefix: ['VITE_', 'VITES_'],
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
})
