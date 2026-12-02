/* Procedural WebAudio — no external files */
(function (G) {
  let ac, master, sfxG, musG, started = false;
  let engineOsc, engineGain, engineFilt, driftGain, musicTimer, musicOn = true;
  let mode = "off"; // title | race | off
  let step = 0;

  G.audio = {
    ready: () => started,
    unlock() {
      if (started) return;
      try {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain();
        master.gain.value = 0.55;
        master.connect(ac.destination);
        sfxG = ac.createGain();
        sfxG.gain.value = 0.9;
        sfxG.connect(master);
        musG = ac.createGain();
        musG.gain.value = 0.22;
        musG.connect(master);
        started = true;
        if (ac.state === "suspended") ac.resume();
        _setupEngine();
        this.setMode("title");
      } catch (e) {
        console.warn("audio failed", e);
      }
    },
    setMode(m) {
      mode = m;
      if (!started) return;
      if (musicTimer) { clearInterval(musicTimer); musicTimer = 0; }
      if (m === "off") {
        musG.gain.setTargetAtTime(0, ac.currentTime, 0.05);
        return;
      }
      musG.gain.setTargetAtTime(m === "title" ? 0.2 : 0.18, ac.currentTime, 0.08);
      step = 0;
      const bpm = m === "title" ? 110 : 148;
      const interval = (60 / bpm) * 0.5 * 1000;
      musicTimer = setInterval(() => _tickMusic(m), interval);
    },
    engine(speed, drifting, boosting) {
      if (!started || !engineOsc) return;
      const t = ac.currentTime;
      const n = G.clamp(speed / 280, 0, 1.4);
      const freq = 48 + n * 140 + (boosting ? 40 : 0);
      engineOsc.frequency.setTargetAtTime(freq, t, 0.04);
      engineFilt.frequency.setTargetAtTime(220 + n * 900, t, 0.05);
      engineGain.gain.setTargetAtTime(0.02 + n * 0.07, t, 0.05);
      driftGain.gain.setTargetAtTime(drifting ? 0.035 + n * 0.03 : 0, t, 0.04);
    },
    beep(kind) {
      if (!started) return;
      const t = ac.currentTime;
      if (kind === "3" || kind === "2" || kind === "1") {
        _tone(t, kind === "1" ? 660 : 440, 0.18, "square", 0.12);
      } else if (kind === "go") {
        _tone(t, 880, 0.28, "square", 0.16);
        _tone(t + 0.08, 1175, 0.25, "square", 0.12);
      } else if (kind === "start") {
        _tone(t, 520, 0.1, "square", 0.08);
      }
    },
    itemGet() { if (!started) return; const t = ac.currentTime; _tone(t, 880, 0.08, "square", 0.08); _tone(t + 0.08, 1320, 0.12, "square", 0.1); },
    itemUse(kind) {
      if (!started) return;
      const t = ac.currentTime;
      if (kind === "rocket") {
        _noise(t, 0.25, 0.12, 800, 200);
        _tone(t, 240, 0.2, "sawtooth", 0.08);
      } else if (kind === "butter") {
        _noise(t, 0.2, 0.08, 400, 120);
        _tone(t, 180, 0.15, "triangle", 0.07);
      } else if (kind === "lightbar") {
        _tone(t, 200, 0.3, "sawtooth", 0.1);
        _tone(t, 400, 0.3, "square", 0.05);
        _noise(t, 0.2, 0.08, 1200, 400);
      }
    },
    boost() { if (!started) return; const t = ac.currentTime; _tone(t, 160, 0.2, "sawtooth", 0.07); _noise(t, 0.18, 0.08, 900, 300); },
    turbo(tier) { if (!started) return; const t = ac.currentTime; _tone(t, 300 + tier * 80, 0.16, "square", 0.08); _tone(t + 0.06, 420 + tier * 80, 0.14, "square", 0.06); },
    hit() { if (!started) return; _noise(ac.currentTime, 0.22, 0.14, 300, 80); _tone(ac.currentTime, 90, 0.2, "sawtooth", 0.08); },
    finish() {
      if (!started) return;
      const t = ac.currentTime;
      [523, 659, 784, 1046].forEach((f, i) => _tone(t + i * 0.12, f, 0.22, "square", 0.1));
    },
    stumble() { if (!started) return; _tone(ac.currentTime, 140, 0.15, "triangle", 0.06); },
  };

  function _setupEngine() {
    engineOsc = ac.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 50;
    engineFilt = ac.createBiquadFilter();
    engineFilt.type = "lowpass";
    engineFilt.frequency.value = 300;
    engineGain = ac.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilt);
    engineFilt.connect(engineGain);
    engineGain.connect(sfxG);
    engineOsc.start();
    const dOsc = ac.createOscillator();
    dOsc.type = "square";
    dOsc.frequency.value = 90;
    const dF = ac.createBiquadFilter();
    dF.type = "bandpass";
    dF.frequency.value = 700;
    dF.Q.value = 2;
    driftGain = ac.createGain();
    driftGain.gain.value = 0;
    dOsc.connect(dF); dF.connect(driftGain); driftGain.connect(sfxG);
    dOsc.start();
  }

  function _tone(t, freq, dur, type, gain) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || "square";
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(sfxG);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function _noise(t, dur, gain, startF, endF) {
    const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buf;
    const f = ac.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(startF, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, endF), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxG);
    src.start(t);
  }

  function _tickMusic(m) {
    if (!started) return;
    const t = ac.currentTime;
    const n = step++;
    if (m === "title") {
      const root = [196, 247, 294, 392, 294, 247, 220, 196];
      const f = root[n % root.length];
      _mus(t, f, 0.28, "triangle", 0.07);
      if (n % 4 === 0) _mus(t, 98, 0.25, "square", 0.04);
      if (n % 8 === 4) _mus(t, 523, 0.08, "square", 0.025);
    } else {
      const bass = [130, 130, 196, 130, 146, 146, 110, 130];
      _mus(t, bass[n % bass.length], 0.22, "square", 0.05);
      if (n % 2 === 0) _mus(t, 98, 0.1, "triangle", 0.03);
      const lead = [392, 0, 494, 392, 587, 0, 523, 392];
      const lf = lead[n % lead.length];
      if (lf) _mus(t, lf, 0.14, "square", 0.03);
      if (n % 4 === 0) _mus(t, 784, 0.05, "square", 0.02);
    }
  }
  function _mus(t, freq, dur, type, gain) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musG);
    o.start(t); o.stop(t + dur + 0.02);
  }
})(window.TK = window.TK || {});
