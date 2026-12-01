// Tiny synthesised sound effects (WebAudio oscillators, no audio files).
// Everything is best-effort: a browser with no audio, or a headless screenshot run,
// plays nothing and the game carries on silently.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (ac === null) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
      amp.gain.setValueAtTime(gain, ac.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(amp).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // A failed beep is never worth stopping the game for.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    shoot() { blip(880, 0.07, 'square', 0.03, 440); },
    hit() { blip(220, 0.16, 'sawtooth', 0.08, 60); },
    boom() { blip(140, 0.3, 'triangle', 0.12, 40); },
    pickup() { blip(660, 0.09, 'sine', 0.06, 990); },
    power() { blip(520, 0.18, 'sine', 0.08, 1040); },
    wave() { blip(330, 0.22, 'triangle', 0.07, 660); },
    over() { blip(330, 0.7, 'sawtooth', 0.09, 55); },
  };
}
