/* LOOP ROOM Rubber Band WebAssembly worker.
 * rubberband-wasm 3.3.0 / Rubber Band Library GPL-2.0.
 * Offline R3 rendering keeps heavy DSP off the UI and audio threads.
 */
importScripts('./rubberband-wasm.umd.min.js');

const OPTION_ENGINE_FINER = 0x20000000;
const OPTION_CHANNELS_TOGETHER = 0x10000000;
const OPTION_PITCH_HIGH_QUALITY = 0x02000000;
// Rubber Band's integration guide recommends this combination for maximum
// quality offline pitch shifting: R3/Finer + linked stereo + high-quality pitch.
const RUBBER_BAND_OPTIONS =
  OPTION_ENGINE_FINER |
  OPTION_CHANNELS_TOGETHER |
  OPTION_PITCH_HIGH_QUALITY;

let apiPromise = null;

async function getApi() {
  if (apiPromise) return apiPromise;
  apiPromise = (async () => {
    if (typeof WebAssembly === 'undefined') {
      throw new Error('WebAssembly is not supported in this browser.');
    }
    const response = await fetch(new URL('./rubberband.wasm', self.location.href));
    if (!response.ok) {
      throw new Error('Could not load the local Rubber Band WASM file (HTTP ' + response.status + ').');
    }
    const module = await WebAssembly.compile(await response.arrayBuffer());
    if (!self.rubberband || !self.rubberband.RubberBandInterface) {
      throw new Error('The Rubber Band WebAssembly wrapper did not load.');
    }
    return self.rubberband.RubberBandInterface.initialize(module);
  })();
  try {
    return await apiPromise;
  } catch (error) {
    apiPromise = null;
    throw error;
  }
}

function report(id, stage, progress) {
  self.postMessage({ type: 'progress', id, stage, progress: Math.max(0, Math.min(1, progress)) });
}

async function processJob(job) {
  const { id, channelBuffers, sampleRate, timeRatio, pitchScale } = job || {};
  if (!Number.isInteger(id) || !Array.isArray(channelBuffers) || !channelBuffers.length) {
    throw new Error('Invalid Rubber Band render request.');
  }
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 192000) {
    throw new Error('Unsupported sample rate: ' + sampleRate);
  }
  if (!Number.isFinite(timeRatio) || timeRatio < 0.25 || timeRatio > 2.0) {
    throw new Error('Unsupported time-stretch ratio: ' + timeRatio);
  }
  if (!Number.isFinite(pitchScale) || pitchScale < 0.25 || pitchScale > 4.0) {
    throw new Error('Unsupported pitch ratio: ' + pitchScale);
  }

  const channels = channelBuffers.length;
  const inputFrames = channelBuffers[0]?.length || 0;
  if (!inputFrames || channelBuffers.some(channel =>
    !(channel instanceof Float32Array) || channel.length !== inputFrames
  )) {
    throw new Error('The selected pad contains invalid or mismatched audio channels.');
  }

  const expectedFrames = Math.max(1, Math.ceil(inputFrames * timeRatio));
  const api = await getApi();
  let state = 0;
  let channelArrayPtr = 0;
  const channelDataPtrs = [];
  const outputChunks = Array.from({ length: channels }, () => []);
  let outputFrames = 0;

  try {
    // EngineFiner selects Rubber Band R3. PitchHighQuality, ChannelsTogether
    // and EngineFiner are the official guide's suggested starting combination
    // for maximum-quality offline pitch shifting.
    state = api.rubberband_new(
      sampleRate,
      channels,
      RUBBER_BAND_OPTIONS,
      timeRatio,
      pitchScale
    );
    if (!state) throw new Error('Rubber Band could not create an audio processor.');

    api.rubberband_set_expected_input_duration(state, inputFrames);
    const blockSize = api.rubberband_get_samples_required(state);
    if (!Number.isInteger(blockSize) || blockSize < 1) {
      throw new Error('Rubber Band returned an invalid processing block size.');
    }

    channelArrayPtr = api.malloc(channels * 4);
    if (!channelArrayPtr) throw new Error('Rubber Band could not allocate its channel table.');

    for (let channel = 0; channel < channels; channel++) {
      const ptr = api.malloc(blockSize * 4);
      if (!ptr) throw new Error('Rubber Band could not allocate an audio channel buffer.');
      channelDataPtrs.push(ptr);
      api.memWritePtr(channelArrayPtr + channel * 4, ptr);
    }

    // Offline R3 uses the documented two-pass workflow: study first, then
    // process/retrieve. The worker serializes requests so a WASM state is
    // never processed concurrently.
    report(id, 'Rubber Band R3 · analysing', 0);
    for (let read = 0; read < inputFrames;) {
      const count = Math.min(blockSize, inputFrames - read);
      for (let channel = 0; channel < channels; channel++) {
        api.memWrite(channelDataPtrs[channel], channelBuffers[channel].subarray(read, read + count));
      }
      read += count;
      api.rubberband_study(state, channelArrayPtr, count, read === inputFrames ? 1 : 0);
      if ((read % (blockSize * 8)) < blockSize) {
        report(id, 'Rubber Band R3 · analysing', 0.45 * read / inputFrames);
      }
    }

    const retrieveAvailable = (drainAll) => {
      while (true) {
        const available = api.rubberband_available(state);
        if (available < 1 || (!drainAll && available < blockSize)) break;
        const requested = Math.min(blockSize, available);
        const received = api.rubberband_retrieve(state, channelArrayPtr, requested);
        if (!received) break;
        for (let channel = 0; channel < channels; channel++) {
          // Copy away from WASM memory before the next process/retrieve call.
          outputChunks[channel].push(new Float32Array(api.memReadF32(channelDataPtrs[channel], received)));
        }
        outputFrames += received;
      }
    };

    report(id, 'Rubber Band R3 · processing', 0.45);
    for (let read = 0; read < inputFrames;) {
      const count = Math.min(blockSize, inputFrames - read);
      for (let channel = 0; channel < channels; channel++) {
        api.memWrite(channelDataPtrs[channel], channelBuffers[channel].subarray(read, read + count));
      }
      read += count;
      api.rubberband_process(state, channelArrayPtr, count, read === inputFrames ? 1 : 0);
      retrieveAvailable(false);
      if ((read % (blockSize * 4)) < blockSize) {
        report(id, 'Rubber Band R3 · processing', 0.45 + 0.5 * read / inputFrames);
      }
    }

    // Offline mode performs its own start padding, delay compensation and
    // duration alignment. Drain the final tail, then keep exactly the target
    // number of frames required by the sampler's cue/BPM timeline.
    retrieveAvailable(true);
    if (outputFrames < expectedFrames) {
      throw new Error(
        'Rubber Band returned ' + outputFrames + ' frames; expected ' + expectedFrames +
        '. The pad was not cached, so LOOP ROOM will not play a silent buffer.'
      );
    }

    const resultChannels = outputChunks.map(chunks => {
      const result = new Float32Array(expectedFrames);
      let offset = 0;
      for (const chunk of chunks) {
        if (offset >= expectedFrames) break;
        const count = Math.min(chunk.length, expectedFrames - offset);
        result.set(chunk.subarray(0, count), offset);
        offset += count;
      }
      return result;
    });

    report(id, 'Rubber Band R3 · ready', 1);
    self.postMessage(
      { type: 'result', id, channels: resultChannels, frames: expectedFrames },
      resultChannels.map(channel => channel.buffer)
    );
  } finally {
    if (state) {
      try { api.rubberband_delete(state); } catch (error) { /* preserve original error */ }
    }
    for (const ptr of channelDataPtrs) {
      try { api.free(ptr); } catch (error) { /* ignore cleanup errors */ }
    }
    if (channelArrayPtr) {
      try { api.free(channelArrayPtr); } catch (error) { /* ignore cleanup errors */ }
    }
  }
}

getApi()
  .then(() => self.postMessage({ type: 'ready', engine: 'Rubber Band R3 / 3.3.0' }))
  .catch(error => self.postMessage({
    type: 'init-error',
    error: error && error.message ? error.message : String(error)
  }));

let queue = Promise.resolve();
self.onmessage = event => {
  const job = event.data;
  if (!job || job.type !== 'process') return;
  queue = queue.then(() => processJob(job)).catch(error => {
    self.postMessage({
      type: 'error',
      id: job.id,
      error: error && error.message ? error.message : String(error)
    });
  });
};
