// Synthesised sound, no audio files: an engine hum that follows speed, a
// skid hiss, countdown beeps and a finish flourish. Everything starts on
// the player's first gesture, so browsers never autoplay.
export function makeAudio() {
  const state = { ctx: null, engine: null, engineGain: null, skid: null, skidGain: null, muted: false };
  return state;
}

export function ensureAudio(state) {
  if (state.ctx || typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    state.ctx = new AC();
    state.engine = state.ctx.createOscillator();
    state.engine.type = 'sawtooth';
    state.engine.frequency.value = 60;
    state.engineGain = state.ctx.createGain();
    state.engineGain.gain.value = 0;
    const filter = state.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    state.engine.connect(filter);
    filter.connect(state.engineGain);
    state.engineGain.connect(state.ctx.destination);
    state.engine.start();
    const buffer = state.ctx.createBuffer(1, state.ctx.sampleRate * 0.5, state.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    state.skid = state.ctx.createBufferSource();
    state.skid.buffer = buffer;
    state.skid.loop = true;
    const skidFilter = state.ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    state.skidGain = state.ctx.createGain();
    state.skidGain.gain.value = 0;
    state.skid.connect(skidFilter);
    skidFilter.connect(state.skidGain);
    state.skidGain.connect(state.ctx.destination);
    state.skid.start();
  } catch (err) {
    state.ctx = null;
  }
}

export function setEngineSound(state, speedNorm, drifting, racing) {
  if (!state.ctx || state.muted) return;
  const t = state.ctx.currentTime;
  state.engineGain.gain.setTargetAtTime(racing ? 0.035 + speedNorm * 0.05 : 0, t, 0.08);
  state.engine.frequency.setTargetAtTime(55 + speedNorm * 160, t, 0.08);
  state.skidGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, t, 0.05);
}

export function beep(state, freq, seconds) {
  if (!state.ctx || state.muted) return;
  const osc = state.ctx.createOscillator();
  const gain = state.ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.08, state.ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, state.ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(state.ctx.destination);
  osc.start();
  osc.stop(state.ctx.currentTime + seconds);
}

export function fanfare(state) {
  if (!state.ctx || state.muted) return;
  [523, 659, 784, 1047].forEach((freq, i) => {
    setTimeout(() => beep(state, freq, 0.22), i * 110);
  });
}

export function toggleMute(state) {
  state.muted = !state.muted;
  if (state.ctx) {
    const t = state.ctx.currentTime;
    if (state.engineGain) state.engineGain.gain.setTargetAtTime(0, t, 0.02);
    if (state.skidGain) state.skidGain.gain.setTargetAtTime(0, t, 0.02);
  }
  return state.muted;
}
