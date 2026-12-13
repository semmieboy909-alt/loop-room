import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'www');
const licenseDir = path.join(webDir, 'licenses');

await mkdir(webDir, { recursive: true });
await mkdir(licenseDir, { recursive: true });

await copyFile(path.join(root, 'index.html'), path.join(webDir, 'index.html'));

// Bundle SoundTouchJS so browser and APK use the exact same, locally hosted engine.
await build({
  entryPoints: [path.join(root, 'scripts', 'soundtouch-entry.mjs')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  minify: true,
  outfile: path.join(webDir, 'soundtouch-engine.js'),
});

// AudioWorklet processors must be served as a separate JavaScript file.
const processorPath = fileURLToPath(import.meta.resolve('@soundtouchjs/audio-worklet/processor'));
await copyFile(processorPath, path.join(webDir, 'soundtouch-processor.js'));

await copyFile(
  path.join(root, 'licenses', 'SoundTouchJS-MPL-2.0.txt'),
  path.join(licenseDir, 'SoundTouchJS-MPL-2.0.txt')
);

console.log('Prepared LOOP ROOM with bundled SoundTouchJS 2.1.1 offline pitch processing.');
