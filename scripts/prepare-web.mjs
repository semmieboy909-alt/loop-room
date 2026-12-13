import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'www');
const licenseDir = path.join(webDir, 'licenses');

await mkdir(webDir, { recursive: true });
await mkdir(licenseDir, { recursive: true });

await copyFile(path.join(root, 'index.html'), path.join(webDir, 'index.html'));
await copyFile(
  path.join(root, 'SignalsmithStretch.mjs'),
  path.join(webDir, 'SignalsmithStretch.mjs')
);
await copyFile(
  path.join(root, 'licenses', 'SignalsmithStretch-MIT.txt'),
  path.join(licenseDir, 'SignalsmithStretch-MIT.txt')
);

console.log('Prepared LOOP ROOM with the official local Signalsmith Stretch 1.3.2 WebAssembly/AudioWorklet engine.');
