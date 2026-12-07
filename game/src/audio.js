// audio.js — every sound is synthesized with WebAudio, so the game ships no
// audio files. The context starts on the first key or click, as browsers ask.
export function createAudio() {
  let ctx = null;
  let cheerGain = null;
  let cheerNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function blip(freqFrom, freqTo, seconds, type, volume) {
    const c = ensure();
    if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, c.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), c.currentTime + seconds);
    gain.gain.setValueAtTime(volume, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + seconds);
    osc.connect(gain).connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + seconds + 0.02);
  }

  function noise(seconds, volume, filterFreq) {
    const c = ensure();
    if (!c) return null;
    const len = Math.floor(c.sampleRate * seconds);
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + seconds);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
    return { src, gain };
  }

  return {
    unlock() {
      ensure();
    },
    kick(power) {
      blip(150 + power * 90, 55, 0.09, 'sine', 0.35);
    },
    pass() {
      blip(420, 260, 0.07, 'triangle', 0.16);
    },
    bounce() {
      blip(220, 140, 0.05, 'sine', 0.1);
    },
    click() {
      blip(660, 520, 0.05, 'square', 0.08);
    },
    whistle(times) {
      const c = ensure();
      if (!c) return;
      for (let i = 0; i < times; i++) {
        const at = c.currentTime + i * 0.32;
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'square';
        osc.frequency.value = 2350;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.linearRampToValueAtTime(0.12, at + 0.02);
        gain.gain.setValueAtTime(0.12, at + 0.22);
        gain.gain.linearRampToValueAtTime(0.0001, at + 0.28);
        osc.connect(gain).connect(c.destination);
        osc.start(at);
        osc.stop(at + 0.3);
      }
    },
    // A crowd roar: band-passed noise that swells, then fades on its own.
    cheer() {
      const c = ensure();
      if (!c) return;
      if (cheerNodes) {
        try { cheerNodes.src.stop(); } catch { /* already stopped */ }
        cheerNodes = null;
      }
      cheerGain = c.createGain();
      cheerGain.gain.setValueAtTime(0.0001, c.currentTime);
      cheerGain.gain.linearRampToValueAtTime(0.5, c.currentTime + 0.25);
      cheerGain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 2.4);
      const len = Math.floor(c.sampleRate * 2.5);
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buffer;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      src.connect(filter).connect(cheerGain).connect(c.destination);
      src.start();
      cheerNodes = { src };
    },
  };
}
