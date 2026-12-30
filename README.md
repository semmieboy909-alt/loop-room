# LOOP ROOM v1.6.0 — mobile sample workstation

LOOP ROOM is a local mobile sampler and loop arranger. The Android app opens in landscape and immersive fullscreen. Audio is decoded and processed locally; imported tracks and projects stay on the device.

## Pitch and time-stretch engine

v1.6.0 replaces the previous realtime Signalsmith route with **Rubber Band Library 3.3.0, R3 / Finer engine**, built for WebAssembly.

- R3/Finer is selected for higher-quality offline processing. It is designed for material where the finer engine's quality is worth the extra CPU.
- The worker runs Rubber Band's documented offline two-pass process (study, then process/retrieve) away from the UI and audio threads.
- Pitch and time ratio are independent: KEY SHIFT is converted to a pitch ratio; BPM/TIME STRETCH sets the output duration ratio.
- The rendered result is cached as an AudioBuffer. A pad tap plays that buffer with a native Web Audio buffer source instead of starting an AudioWorklet pitch engine.
- Pitch/time controls debounce and pre-render the new result after the user stops adjusting them.
- The sequencer uses the same cached, rendered pad buffers as individual pad buttons. It does not have a separate pitch-processing implementation.
- Rubber Band's offline processing handles its own start padding and delay compensation. LOOP ROOM crops to the requested output duration.
- The WASM, wrapper, worker, and license are bundled locally in the website/APK. Pitch does not need an internet connection after the app has loaded its assets.

R3/Finer uses more processing power than the faster engine. A longer or complex sample may take a moment to render the first time; after it is cached, pad playback is immediate. The target Samsung still needs an acoustic test; build success and JavaScript checks do not prove subjective audio quality.

## Sequencer

The SEQUENCER tab arranges existing pads in order. Each step can choose a pad, repeat it 1–16 times, move, or delete it. CHAIN LOOP repeats the whole arrangement. The sequencer renders each unique pad first and then schedules normal AudioBufferSourceNodes, so it shares the pad engine/cache and avoids pitch calculations during playback.

## Saving sessions and projects

The app uses IndexedDB on the device:
- The latest session is auto-saved, including settings, pad cue ranges and processing controls, BPM, effects, and sequence steps.
- The PROJECTS button lets you save named projects, reopen them, and delete them.
- Imported source audio is stored locally so a saved project can restore its track after closing and reopening the app.
- Projects are local to this browser/app installation. They are not uploaded or synced to another device. Clearing app data or uninstalling the app may erase them.

## Build and publish

- `npm run prepare:web` copies the app, Rubber Band worker, WASM binary, UMD wrapper, and license files into `www/`.
- GitHub Actions deploys the built `www/` folder to GitHub Pages and builds the Samsung APK.
- Android app version is taken from `package.json`; v1.6.0 uses Android versionCode 11.

## Licensing and source

Rubber Band Library and the `rubberband-wasm` WebAssembly wrapper are GPL version 2 software. Because this build integrates and distributes them, LOOP ROOM v1.6.0 is marked GPL-2.0-only. The GPL-2.0 license is included in this repository and app assets. The corresponding app source and build scripts are available in this repository.

- Rubber Band Library source and licensing: https://breakfastquay.com/rubberband/
- Rubber Band WebAssembly wrapper: https://github.com/Daninet/rubberband-wasm
- This application's corresponding source: https://github.com/semmieboy909-alt/loop-room


## v1.7.1 Serato-style layout pass

- Split the track metadata strip (track title, source BPM, key, time) from the transport row (play, load, trigger, mono/poly, cue, project BPM, sync, loop).
- Rebalanced the landscape grid to give the source waveform more height relative to the 8×4 cue-pad surface.
- Reordered the pad toolbar so sample finding and editing actions begin at the left, while view switching and keyboard mode sit at the right.
- Removed pad number/time overlays; the lower two rows retain their keyboard shortcut labels. All cue pads and their touch handlers remain active.
- Existing Rubber Band R3 offline rendering and project/session persistence are preserved.


## v1.7.1 reference calibration

The 32 pad background swatches were sampled from the provided Serato Sample screenshot and arranged row-by-row. Rotary pointer and numeric step arrows use the red indicator colour from the reference. The Key Shift label no longer includes the app-only LOCKED annotation.


## v1.7.1 sampler workflow and audio analysis update

- Merged source metadata (track title, BPM, estimated key and duration) into the same compact transport deck as play/load/trigger/mono/cue/project BPM/sync/loop controls, removing an extra row and returning vertical space to the waveform and pad bank.
- Waveform analysis now calculates low, mid and high frequency-band energy from the real decoded audio; the main waveform uses those actual band ratios for its spectrum colours. Cue ranges remain overlaid with a warm selection tint and retain their cue handles.
- Added a lightweight FFT/chroma-based musical-key estimate across up to 48 windows of the loaded audio, reporting the most likely major/minor key in the source-key selector. The user can override it manually; short, noisy or harmonically ambiguous material may be uncertain.
- Extended per-pad time stretch to -75% through +300%, within the bundled Rubber Band offline ratio range (0.25×–4×). Key Shift remains independent and is still measured in semitones.
- Attack/release controls now use the full 0–10 second range. Pad release is a real linear gain ramp instead of a short exponential stop.
- Updated the Options description to reflect that the Rubber Band WebAssembly worker is bundled locally and runs offline after installation.
- Existing local IndexedDB projects, cue positions, source audio and sequencer architecture are preserved. Stem separation remains intentionally unavailable until a genuine offline model can be bundled and tested; no decorative stem switches were added.


## v1.7.1 control consistency and project migration

- Per-pad LEVEL now uses -12 to +12 dB, converted to linear gain for playback with headroom preserved through the output compressor.
- Existing projects created before v1.7.0 are migrated from their former 0–1 linear level values to equivalent dB values on restore. Existing cue positions, source tracks, settings and sequences remain intact.
- The sequencer uses the same dB gain and per-pad attack/release settings as pad playback.
- Keyboard HOLD now starts on keydown and releases on keyup; repeat events are ignored, and focus loss releases any held keyboard pads. Touch HOLD captures the pointer so lifting outside the button still releases the cue.
