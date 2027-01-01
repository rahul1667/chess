import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const wwwDir = path.join(root, 'www');
const wwwAssetsDir = path.join(wwwDir, 'assets');

const filesToCopy = [
  'index.html',
  'styles.css',
  'engine.js',
  'pieces.js',
  'board3d.js',
  'online.js',
  'app.js',
  'manifest.json',
  'sw.js',
  'privacy-policy.html',
];

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwAssetsDir, { recursive: true });

for (const file of filesToCopy) {
  const src = path.join(root, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(wwwDir, file));
  }
}

const iconSrc = path.join(root, 'playstore-assets', 'icon-512.png');
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, path.join(wwwAssetsDir, 'icon-512.png'));
}

console.log('Synced web files into www/ successfully.');
