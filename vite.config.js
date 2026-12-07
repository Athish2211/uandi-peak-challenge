import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Serves <root>/data/*.json at /<base>/data/ in dev/preview and copies it into dist/data/ on build.
 */
function syncRewardsDataPlugin() {
  let outDir = 'dist';
  let basePath = '/';
  const dataDir = path.resolve(process.cwd(), 'data');

  function copyDirSync(src, dest) {
    if (!fs.existsSync(src)) return;
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      if (entry.isDirectory()) {
        copyDirSync(srcPath, destPath);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }

  return {
    name: 'sync-rewards-data',
    configResolved(config) {
      outDir = config.build.outDir;
      basePath = config.base || '/';
    },
    configureServer(server) {
      const prefix = `${basePath.replace(/\/$/, '')}/data/`;
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (!cleanUrl.startsWith(prefix)) return next();
        const rel = cleanUrl.slice(prefix.length);
        const filePath = path.resolve(dataDir, rel);
        if (!filePath.startsWith(dataDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          return next();
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        fs.createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      copyDirSync(dataDir, path.resolve(process.cwd(), outDir, 'data'));
    },
  };
}

export default defineConfig({
  plugins: [react(), syncRewardsDataPlugin()],
  base: '/uandi-peak-challenge/',
});
