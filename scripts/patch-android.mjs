import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
let xml = await readFile(manifestPath, 'utf8');

const activityPattern = /<activity\\b(?=[^>]*android:name="[^"]*MainActivity")[^>]*>/s;
const match = xml.match(activityPattern);
if (!match) {
  throw new Error('Could not find Capacitor MainActivity in AndroidManifest.xml');
}

let activityTag = match[0];
if (/android:screenOrientation="/.test(activityTag)) {
  activityTag = activityTag.replace(/android:screenOrientation="[^"]*"/, 'android:screenOrientation="landscape"');
} else {
  activityTag = activityTag.replace(/>$/, ' android:screenOrientation="landscape">');
}
xml = xml.replace(match[0], activityTag);
await writeFile(manifestPath, xml, 'utf8');

const stringsPath = path.resolve('android/app/src/main/res/values/strings.xml');
try {
  let strings = await readFile(stringsPath, 'utf8');
  if (/<string name="app_name">[\\s\\S]*?<\\/string>/.test(strings)) {
    strings = strings.replace(/<string name="app_name">[\\s\\S]*?<\\/string>/, '<string name="app_name">LOOP ROOM</string>');
  }
  await writeFile(stringsPath, strings, 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

console.log('Configured LOOP ROOM to launch in landscape.');
