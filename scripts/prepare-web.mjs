import { mkdir, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'www');

await mkdir(webDir, { recursive: true });
await copyFile(path.join(root, 'index.html'), path.join(webDir, 'index.html'));

console.log('Prepared LOOP ROOM web assets for the Android app.');
