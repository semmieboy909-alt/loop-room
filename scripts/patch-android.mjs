import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';

async function findFiles(directory, predicate, found = []) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await findFiles(fullPath, predicate, found);
    else if (predicate(fullPath)) found.push(fullPath);
  }
  return found;
}

// Force landscape orientation in the Android launcher activity.
const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
let xml = await readFile(manifestPath, 'utf8');
const activityPattern = /<activity\b(?=[^>]*android:name="[^"]*MainActivity")[^>]*>/s;
const activity = xml.match(activityPattern);
if (!activity) throw new Error('Could not find Capacitor MainActivity in AndroidManifest.xml');

let activityTag = activity[0];
if (/android:screenOrientation="/.test(activityTag)) {
  activityTag = activityTag.replace(/android:screenOrientation="[^"]*"/, 'android:screenOrientation="landscape"');
} else {
  activityTag = activityTag.replace(/>$/, ' android:screenOrientation="landscape">');
}
xml = xml.replace(activity[0], activityTag);
await writeFile(manifestPath, xml, 'utf8');

// Hide Android status and navigation bars in immersive mode.
// Edge/system gestures may reveal them temporarily; Android controls that behavior.
const javaFiles = await findFiles(path.resolve('android/app/src/main/java'), file => path.basename(file) === 'MainActivity.java');
if (javaFiles.length !== 1) {
  throw new Error('Expected exactly one generated MainActivity.java, found ' + javaFiles.length);
}
const mainActivityPath = javaFiles[0];
const previousActivity = await readFile(mainActivityPath, 'utf8');
const packageMatch = previousActivity.match(/^package\s+([\w.]+);/m);
if (!packageMatch) throw new Error('Could not read MainActivity package name');
const packageName = packageMatch[1];

const mainActivity = `package ${packageName};

import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        hideSystemBars();
    }

    @Override
    public void onResume() {
        super.onResume();
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                );
                controller.hide(
                    WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars()
                );
            }
        } else {
            int flags = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN;
            getWindow().getDecorView().setSystemUiVisibility(flags);
        }
    }
}
`;
await writeFile(mainActivityPath, mainActivity, 'utf8');

// Keep Android's installed-app version in sync with the on-screen version badge.
const gradleFiles = await findFiles(path.resolve('android/app'), file => /build\.gradle(?:\.kts)?$/.test(file));
const appGradle = gradleFiles.find(file => path.basename(path.dirname(file)) === 'app');
if (!appGradle) throw new Error('Could not find android/app/build.gradle');
let gradle = await readFile(appGradle, 'utf8');
const codePattern = /(\bversionCode\s*=?\s*)\d+/;
const namePattern = /(\bversionName\s*=?\s*)["'][^"']*["']/;
if (!codePattern.test(gradle) || !namePattern.test(gradle)) {
  throw new Error('Could not update Android versionCode/versionName in ' + appGradle);
}
gradle = gradle.replace(codePattern, (_match, prefix) => prefix + '15');
gradle = gradle.replace(namePattern, (_match, prefix) => prefix + '"1.7.0"');
await writeFile(appGradle, gradle, 'utf8');

// Keep the launcher name clean and consistent.
const stringsPath = path.resolve('android/app/src/main/res/values/strings.xml');
try {
  let strings = await readFile(stringsPath, 'utf8');
  if (/<string name="app_name">[\s\S]*?<\/string>/.test(strings)) {
    strings = strings.replace(/<string name="app_name">[\s\S]*?<\/string>/, '<string name="app_name">LOOP ROOM</string>');
  }
  await writeFile(stringsPath, strings, 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

console.log('Configured LOOP ROOM v1.7.0: integrated single-row transport, spectral waveform, automatic key estimate, expanded stretch and envelope controls, landscape immersive fullscreen, Android versionCode 15.');
