// Semua bunyi disintesis WebAudio — tanpa file suara sama sekali.
// AudioContext dibuat malas saat interaksi pertama, supaya autoplay
// browser tidak memblokir dan headless tetap jalan tanpa error.
export function createAudio() {
  let ctx = null;
  let master = null;
  let lastResumeTry = 0;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function resume() {
    const c = ensure();
    // Jangan spam resume tiap frame: cukup sekali per detik.
    if (c && c.state === 'suspended' && performance.now() - lastResumeTry > 1000) {
      lastResumeTry = performance.now();
      c.resume().catch(() => {});
    }
  }

  function tone(freqStart, freqEnd, seconds, type, volume, when = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
    }
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  function noise(seconds, volume, filterFreq, when = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const length = Math.max(1, Math.floor(c.sampleRate * seconds));
    const buffer = c.createBuffer(1, length, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    const source = c.createBufferSource();
    source.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + seconds + 0.05);
  }

  return {
    unlock() {
      resume();
    },
    // Peluit: dua nada pendek (kick-off / gol), atau satu panjang (full-time).
    whistle(long = false) {
      resume();
      if (long) {
        tone(2350, 2350, 1.1, 'square', 0.16);
        tone(2350, 2100, 0.5, 'square', 0.12, 1.15);
      } else {
        tone(2350, 2350, 0.28, 'square', 0.16);
        tone(2350, 2350, 0.34, 'square', 0.16, 0.36);
      }
    },
    // Tendangan: derau singkat + sine yang jatuh nadanya.
    kick(hard = false) {
      resume();
      noise(0.09, hard ? 0.5 : 0.32, 900);
      tone(hard ? 240 : 180, 55, 0.16, 'sine', hard ? 0.5 : 0.34);
    },
    // Operan: bunyi ringan, nada naik sedikit.
    pass() {
      resume();
      noise(0.06, 0.18, 1400);
      tone(320, 470, 0.09, 'sine', 0.16);
    },
    // Pantulan bola di garis atau pemain.
    bounce() {
      resume();
      noise(0.05, 0.2, 500);
      tone(140, 90, 0.07, 'sine', 0.2);
    },
    // Sorak gol: derau keramaian + nada-nada naik.
    cheer() {
      resume();
      noise(1.6, 0.4, 1100);
      tone(523, 523, 0.22, 'triangle', 0.2, 0.05);
      tone(659, 659, 0.22, 'triangle', 0.2, 0.28);
      tone(784, 784, 0.4, 'triangle', 0.24, 0.51);
    },
  };
}
