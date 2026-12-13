import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'www');

await mkdir(webDir, { recursive: true });
await copyFile(path.join(root, 'index.html'), path.join(webDir, 'index.html'));
await copyFile(path.join(root, 'SignalsmithStretch.mjs'), path.join(webDir, 'SignalsmithStretch.mjs'));

console.log('Prepared LOOP ROOM web assets and bundled Signalsmith Stretch 1.3.2 for Android.');
