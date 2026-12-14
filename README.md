# LOOP ROOM v1.4.4 — mobile sample workstation

Open this app on an HTTPS origin (GitHub Pages), not from a local `content://` file URL. Audio is decoded and processed locally in your browser; your songs are not uploaded to this repository.

## Publish
The GitHub Actions workflow in `.github/workflows/pages.yml` deploys the repository root to GitHub Pages on every push to `main`. In the repository's Settings → Pages, select **GitHub Actions** as the build and deployment source if it is not already selected.

The app bundles the official Signalsmith Stretch 1.3.2 Web Audio/WASM module locally under the MIT license. Pitch and time-stretch processing run in an AudioWorklet; no CDN download is needed.

## Pad playback
Pads render their selected cue range into a short PCM WAV clip and play it through the browser's native media element. This keeps basic pad playback independent from AudioContext startup. The TEST button uses the same native media playback route.

## Waveform navigation and cue duplication

- Tap the source waveform to place the playhead.
- Drag an open area of the waveform to pan through the track.
- Pinch on touch screens or use the mouse wheel to zoom around the pointer; use **FIT** to show the full track.
- Drag the cue handles to change a pad's in/out points.
- Select a pad and use **COPY** then **PASTE** to duplicate its cue and processing settings into the next free pad. Ctrl+C / Ctrl+V also work when a hardware keyboard is connected.

## Sequencer

The **SEQUENCER** tab builds an ordered chain from existing cue pads. Each step can select a pad, repeat it 1–16 times, move up/down, or be removed. **CHAIN LOOP** repeats the complete arrangement until stopped.

Pads are preloaded before playback. Short crossfades are scheduled between adjacent steps and around the end of the chain so transitions do not have a deliberate silent gap. Cue loops also receive a short boundary crossfade.

## Effects

The sequencer's master effects include tempo-synchronised delay and a convolution reverb with Room, Plate, and Hall impulse options. Both effects run locally through the Web Audio API.

## Pitch and time-stretch engine

LOOP ROOM uses the official Signalsmith Stretch 1.3.2 Web Audio/WASM AudioWorklet release. The cue start/end points remain in source-file time. The processing pipeline uses the documented `start()` API so Signalsmith applies its built-in output-latency compensation; the earlier manual `schedule({active: true})` start at output time zero is no longer used.

- KEY SHIFT changes semitones.
- Project BPM and TIME STRETCH determine playback rate and output duration.
- The Signalsmith module is bundled locally for both GitHub Pages and the Android APK.
- The module's MIT license is included in `www/licenses`.


## Pitch render edge fix (v1.4.4)

The Signalsmith Stretch renderer now reserves render time for the worklet's output latency, queries the exact output latency through the AudioWorklet, and crops only that leading processing delay. The resulting AudioBuffer starts at the selected cue's original source time and has the exact target frame count. This prevents short pitch-processed cues from being truncated or rendered as silence.


The pitch renderer now adds reflected end-context to avoid cutting the processor's analysis window off at the cue boundary. It also keeps Signalsmith active for a short processing tail beyond the audible cue, then returns only the exact requested cue length. This keeps the pad duration unchanged while preventing the processor's stop transition from affecting the final audible frames.

The v1.4.4 deployment uses a clean workflow run so the Pages artifact is unique to that publication attempt.
