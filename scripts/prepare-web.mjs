import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'www');
const licenseDir = path.join(webDir, 'licenses');
const rubberBandDist = path.join(root, 'node_modules', 'rubberband-wasm', 'dist');
const rubberBandLicense = path.join(root, 'node_modules', 'rubberband-wasm', 'LICENSE');

await mkdir(webDir, { recursive: true });
await mkdir(licenseDir, { recursive: true });

// App UI + dedicated worker. All pitch processing stays local/offline.
await copyFile(path.join(root, 'index.html'), path.join(webDir, 'index.html'));
await copyFile(path.join(root, 'rubberband-worker.js'), path.join(webDir, 'rubberband-worker.js'));

// Pin and bundle the npm package files locally so the installed APK works offline.
await copyFile(
  path.join(rubberBandDist, 'index.umd.min.js'),
  path.join(webDir, 'rubberband-wasm.umd.min.js')
);
await copyFile(
  path.join(rubberBandDist, 'rubberband.wasm'),
  path.join(webDir, 'rubberband.wasm')
);
await copyFile(
  rubberBandLicense,
  path.join(licenseDir, 'RubberBand-GPL-2.0.txt')
);
await copyFile(
  path.join(root, 'LICENSE'),
  path.join(licenseDir, 'LOOP-ROOM-GPL-2.0.txt')
);

console.log('Prepared LOOP ROOM with local Rubber Band 3.3.0 WebAssembly, R3 high-quality offline rendering, and GPL-2.0 notices.');
