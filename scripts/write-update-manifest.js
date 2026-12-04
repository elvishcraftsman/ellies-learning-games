// Writes latest-linux.yml next to an AppImage: what the in-app updater (electron-updater) reads
// to learn the newest version and verify the download.
// Usage: node scripts/write-update-manifest.js <file.AppImage> <version>
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const [file, version] = process.argv.slice(2);
if (!file || !version) { console.error('Usage: write-update-manifest.js <file.AppImage> <version>'); process.exit(1); }
const buf = fs.readFileSync(file);
const name = path.basename(file);
const sha512 = crypto.createHash('sha512').update(buf).digest('base64');
const out = path.join(path.dirname(file), 'latest-linux.yml');
fs.writeFileSync(out, [
  `version: ${version}`,
  'files:',
  `  - url: ${name}`,
  `    sha512: ${sha512}`,
  `    size: ${buf.length}`,
  `path: ${name}`,
  `sha512: ${sha512}`,
  `releaseDate: '${new Date().toISOString()}'`,
  '',
].join('\n'));
console.log(`Wrote ${out}`);
