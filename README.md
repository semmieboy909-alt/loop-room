# LOOP ROOM v1.5.1 — mobile sample workstation

LOOP ROOM is a local mobile sampler and loop arranger. The Android app opens in landscape and immersive fullscreen. Audio is decoded and processed locally; the original track stays on the device.

## Audio engine

- The app uses the official Signalsmith Stretch 1.3.2 Web Audio/WASM AudioWorklet build, bundled locally under its MIT license.
- Pad triggers share a cached realtime worklet per cue, avoiding a fresh pitch-engine boot on every tap.
- The sequencer uses realtime pitch processing rather than the old silent offline-render route. Pitched pad occurrences are prepared as separate scheduled worklet instances so repeated cues do not overwrite each other's events.
- Unprocessed cues use native AudioBufferSourceNodes.
- Cue points remain in source-file time. KEY SHIFT, TIME STRETCH and project BPM are independent controls.
- Test pitch and transitions on the target Samsung; audio behaviour can vary by Android WebView/device.

## Sequencer

The SEQUENCER tab arranges existing pads in order. Each step can choose a pad, repeat it 1–16 times, move, or delete it. CHAIN LOOP repeats the entire arrangement. Pitched steps use scheduled Signalsmith worklets; ordinary steps use native buffer sources. Small transitions are applied between different pads.

## Saving sessions and projects

The app uses IndexedDB on the device:
- The latest session is auto-saved, including settings, pad cue ranges and processing controls, BPM, effects, and sequence steps.
- The PROJECTS button lets you save named projects, reopen them, and delete them.
- Imported source audio is stored locally so a saved project can restore its track after closing and reopening the app.
- Projects are local to this browser/app installation. They are not uploaded or synced to another device. Clearing app data or uninstalling the app may erase them.

## Build and publish

- `npm run prepare:web` copies the app and official Signalsmith module into `www/`.
- GitHub Actions deploys the built `www/` folder to GitHub Pages.
- The Android workflow builds a landscape immersive APK and publishes a direct GitHub Release download. Android app version is taken from `package.json`.


## v1.5.1 Signalsmith integration correction

Realtime pitch worklets receive channel data with the ArrayBuffer transfer list, as shown in the official Signalsmith Web Audio demo. Pad and sequence start times are expressed in the output-time domain; LOOP ROOM no longer adds worklet output latency a second time because Signalsmith compensates for that latency internally. The app version is 1.5.1 (Android versionCode 10).
