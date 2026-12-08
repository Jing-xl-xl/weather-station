import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const repo = process.env.GITHUB_REPOSITORY?.split('/')[1];
const base = process.env.PAGES_BASE || (process.env.GITHUB_ACTIONS && repo ? `/${repo}/` : '/');


function precacheManifest() {
  let root = process.cwd();
  let outDir = 'dist';
  let base = '/';
  return {
    name: 'weather-precache-manifest',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = config.build.outDir;
      base = config.base;
    },
    closeBundle() {
      const output = path.resolve(root, outDir);
      if (!fs.existsSync(output)) return;
      const allowed = (file) => {
        const rel = path.relative(output, file).split(path.sep).join('/');
        if (rel === 'sw.js' || rel === 'precache-manifest.json' || rel.endsWith('.map')) return false;
        if (rel.startsWith('cards/')) return false;
        return rel === 'index.html' || rel === 'recover.html' || rel === 'manifest.webmanifest'
          || rel === 'icon-192.png' || rel === 'icon-512.png' || rel === 'icon.svg'
          || rel.startsWith('assets/') || rel.startsWith('decor/') || rel.startsWith('fonts/');
      };
      const urls = [];
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(full);
          else if (allowed(full)) {
            const rel = path.relative(output, full).split(path.sep).join('/');
            urls.push(`${base}${rel}`);
          }
        }
      };
      walk(output);
      urls.sort();
      fs.writeFileSync(path.join(output, 'precache-manifest.json'), JSON.stringify({
        version: Date.now(),
        urls,
      }, null, 2));
      console.log(`[precache] wrote ${urls.length} shell assets`);
    },
  };
}
export default defineConfig({
  plugins: [precacheManifest()],
  base,
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
