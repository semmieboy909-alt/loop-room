# LOOP ROOM — mobile sample workstation

Open this app on an HTTPS origin (GitHub Pages), not from a local `content://` file URL. Audio is decoded and processed locally in your browser; your songs are not uploaded to this repository.

## Publish
The GitHub Actions workflow in `.github/workflows/pages.yml` deploys the repository root to GitHub Pages on every push to `main`. In the repository's Settings → Pages, select **GitHub Actions** as the build and deployment source if it is not already selected.

The app loads the official `signalsmith-stretch` 1.3.2 Web Audio/WASM module from jsDelivr. Internet access is needed to load the engine.

## Pad playback
Pads render their selected cue range into a short PCM WAV clip and play it through the browser's native media element. This keeps basic pad playback independent from AudioContext startup. The TEST button uses the same native media playback route.
