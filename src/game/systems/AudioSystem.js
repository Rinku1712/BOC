// Nostalgic Indian Open-World Instrumental Progression (Gmaj7 - Bm7 - Em9 - Cmaj9 - Am9 - D6sus4)
const NOSTALGIA_BARS = [
  { root: 196.0, arp: [196.0, 293.66, 369.99, 493.88], melody: [587.33, null, 493.88, 440.0], flute: [null, 739.99, 659.25, null] },
  { root: 246.94, arp: [246.94, 369.99, 440.0, 587.33], melody: [493.88, 440.0, 392.0, null], flute: [587.33, null, 493.88, 440.0] },
  { root: 164.81, arp: [164.81, 246.94, 293.66, 392.0], melody: [392.0, null, 440.0, 493.88], flute: [null, 659.25, 587.33, null] },
  { root: 130.81, arp: [130.81, 196.0, 246.94, 293.66], melody: [493.88, 440.0, 392.0, 329.63], flute: [587.33, 659.25, 587.33, null] },
  { root: 220.0, arp: [220.0, 329.63, 392.0, 493.88], melody: [440.0, null, 392.0, 369.99], flute: [null, 587.33, 493.88, 440.0] },
  { root: 196.0, arp: [196.0, 293.66, 329.63, 440.0], melody: [392.0, 440.0, 493.88, null], flute: [659.25, null, 587.33, null] },
  { root: 130.81, arp: [130.81, 196.0, 246.94, 329.63], melody: [329.63, 392.0, 440.0, 493.88], flute: [587.33, 493.88, null, 440.0] },
  { root: 146.83, arp: [146.83, 220.0, 293.66, 369.99], melody: [440.0, null, 392.0, 369.99], flute: [440.0, 587.33, 493.88, null] },
];

export const HORN_PROFILES = {
  car: { freqs: [412, 518], wave: 'sawtooth', filterHz: 1150, dur: 0.16, doubleTap: true, gain: 0.34 },
  auto: { freqs: [535], wave: 'sawtooth', filterHz: 1350, dur: 0.19, doubleTap: false, gain: 0.28 },
  bike: { freqs: [628, 1256], wave: 'square', filterHz: 1550, dur: 0.15, doubleTap: false, gain: 0.24 },
  bus: { freqs: [276, 348], wave: 'sawtooth', filterHz: 820, dur: 0.38, doubleTap: false, gain: 0.44 },
  truck: { freqs: [176, 221], wave: 'sawtooth', filterHz: 620, dur: 0.52, doubleTap: false, gain: 0.5 },
};

export function resolveHornClass(vehicleType = 'car') {
  if (!vehicleType) return 'car';
  if (vehicleType === 'auto') return 'auto';
  if (['bike', 'scooter', 'nakedbike', 'advbike', 'sportbike'].includes(vehicleType)) return 'bike';
  if (['bus', 'hrgreen', 'ebus', 'citybus', 'privatebus'].includes(vehicleType)) return 'bus';
  if (['truck', 'container', 'van', 'tractor'].includes(vehicleType)) return 'truck';
  return 'car';
}

export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.vehicleGain = null;
    this.hornGain = null;
    this.envGain = null;
    this.dialogueGain = null;
    this.sfxGain = null;

    this.startedOnce = false;
    this.muted = false;
    this.paused = false;
    this.duckFactor = 1.0;
    this.mood = 'exploration';

    this.masterVolume = 0.85;
    this.musicVolume = 0.55;
    this.vehicleVolume = 0.75;
    this.hornVolume = 0.7;
    this.environmentVolume = 0.75;
    this.dialogueVolume = 0.85;
    this.sfxVolume = 0.8;

    // Lightweight fixed pools & timers
    this._musicTimer = null;
    this._barIdx = 0;
    this._beatIdx = 0;
    this._activeHorns = 0;
    this._lastAiHornTime = 0;
    this._lastTrainHornTime = 0;
    this._lastStationChimeTime = 0;
    this._lastRailClackTime = 0;
    this._lastBrakeScreechTime = 0;
    this._birdCooldown = 1.8;
    this._thunderCooldown = 9;

    // Continuous low-CPU ambient/engine nodes
    this._engineOsc = null;
    this._engineFilter = null;
    this._engineGain = null;
    this._craftOsc = null;
    this._craftGain = null;
    this._windFilter = null;
    this._marketGain = null;
    this._rainGain = null;
    this._noiseBuf = null;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => { });
      }
      return;
    }
    if (this.startedOnce) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.startedOnce = true;

      // Soft master limiter compressor prevents harsh digital clipping during busy intersections
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 18;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.008;
      limiter.release.value = 0.22;

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.vehicleGain = this.ctx.createGain();
      this.hornGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();
      this.dialogueGain = this.ctx.createGain();
      this.sfxGain = this.dialogueGain; // Backwards-compatible alias

      // Warm low-pass on music master for gentle acoustic/nostalgic character
      const musicFilter = this.ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 2600;
      musicFilter.Q.value = 0.4;

      this.musicGain.connect(musicFilter);
      musicFilter.connect(this.masterGain);
      this.vehicleGain.connect(this.masterGain);
      this.hornGain.connect(this.masterGain);
      this.envGain.connect(this.masterGain);
      this.dialogueGain.connect(this.masterGain);
      this.masterGain.connect(limiter);
      limiter.connect(this.ctx.destination);

      this._initSharedNoiseAndLoops();
      this._initWarmMusicDrone();
      this._initVehicleEngineNode();
      this.applyVolumes(this.masterVolume, this.musicVolume, this.sfxVolume, this.paused);

      // Low-CPU musical beat scheduler (~390ms interval matches 76 BPM eighth/quarter phrasing)
      if (!this._musicTimer) {
        this._musicTimer = setInterval(() => this._stepMusicScheduler(), 395);
      }
    } catch {
      // AudioContext may be blocked until first user gesture or absent in test DOM
    }
  }

  _initSharedNoiseAndLoops() {
    const sampleRate = this.ctx.sampleRate || 44100;
    const bufLen = sampleRate * 4;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.2;
    }
    this._noiseBuf = noiseBuf;

    // 1. Breeze & Trees Rustling Loop
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    this._windFilter = this.ctx.createBiquadFilter();
    this._windFilter.type = 'lowpass';
    this._windFilter.frequency.value = 340;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.16;
    windSrc.connect(this._windFilter);
    this._windFilter.connect(windGain);
    windGain.connect(this.envGain);
    windSrc.start();

    // 2. Market Crowd & Street Murmur Loop (formant bandpass noise, dynamically gated by location)
    const mktSrc = this.ctx.createBufferSource();
    mktSrc.buffer = noiseBuf;
    mktSrc.loop = true;
    const mktFilter = this.ctx.createBiquadFilter();
    mktFilter.type = 'bandpass';
    mktFilter.frequency.value = 520;
    mktFilter.Q.value = 1.4;
    this._marketGain = this.ctx.createGain();
    this._marketGain.gain.value = 0;
    mktSrc.connect(mktFilter);
    mktFilter.connect(this._marketGain);
    this._marketGain.connect(this.envGain);
    mktSrc.start();

    // 3. Rain Sound Loop (gated cleanly by weather)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.7;
    this._rainGain = this.ctx.createGain();
    this._rainGain.gain.value = 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this._rainGain);
    this._rainGain.connect(this.envGain);
    rainSrc.start();
  }

  _initWarmMusicDrone() {
    // Subtle warm tanpura-inspired strings pad underneath melodic piano/guitar/flute
    [
      { freq: 98.0, type: 'sine', amp: 0.13, lfoFreq: 0.04 },
      { freq: 146.83, type: 'sine', amp: 0.09, lfoFreq: 0.055 },
      { freq: 196.0, type: 'triangle', amp: 0.05, lfoFreq: 0.035 },
    ].forEach(({ freq, type, amp, lfoFreq }) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = amp;

      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      lfo.frequency.value = lfoFreq;
      lfoG.gain.value = amp * 0.35;
      lfo.connect(lfoG);
      lfoG.connect(gain.gain);
      lfo.start();

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start();
    });
  }

  _initVehicleEngineNode() {
    // Warm subtle engine purr (low-passed triangle — never harsh buzz)
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 56;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 140;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.vehicleGain);
    osc.start();
    this._engineOsc = osc;
    this._engineFilter = filt;
    this._engineGain = gain;

    const cOsc = this.ctx.createOscillator();
    cOsc.type = 'sine';
    cOsc.frequency.value = 68;
    const cGain = this.ctx.createGain();
    cGain.gain.value = 0;
    cOsc.connect(cGain);
    cGain.connect(this.vehicleGain);
    cOsc.start();
    this._craftOsc = cOsc;
    this._craftGain = cGain;
  }

  _stepMusicScheduler() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.paused) return;
    if (this.masterVolume * this.musicVolume <= 0.01) return;

    const bar = NOSTALGIA_BARS[this._barIdx % NOSTALGIA_BARS.length];
    const beat = this._beatIdx % 4;
    const now = this.ctx.currentTime + 0.02;

    // 1. Acoustic Guitar gentle fingerpicked arpeggio every beat
    const gFreq = bar.arp[beat];
    if (gFreq) {
      this._playAcousticGuitarNote(gFreq, now, 0.14);
    }

    // 2. Soft Felt Piano nostalgic motif note
    const pFreq = bar.melody[beat];
    if (pFreq && (this.mood !== 'driving' || beat % 2 === 0)) {
      this._playFeltPianoNote(pFreq, now + 0.01, this.mood === 'emotional' ? 0.16 : 0.12);
    }

    // 3. Soft Indian Bansuri Flute phrase during exploration & emotional moods
    const fFreq = bar.flute[beat];
    if (fFreq && (this.mood === 'emotional' || (this.mood === 'exploration' && this._barIdx % 2 === 1))) {
      this._playBansuriNote(fFreq, now + 0.06, 0.68, this.mood === 'emotional' ? 0.13 : 0.09);
    }

    this._beatIdx++;
    if (this._beatIdx >= 4) {
      this._beatIdx = 0;
      this._barIdx = (this._barIdx + 1) % NOSTALGIA_BARS.length;
    }
  }

  _playAcousticGuitarNote(freq, start, amp) {
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(1250, start);
    filt.frequency.exponentialRampToValueAtTime(340, start + 0.9);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(amp, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 1.35);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + 1.4);
  }

  _playFeltPianoNote(freq, start, amp) {
    const osc = this.ctx.createOscillator();
    const filt = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(980, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(amp, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 1.85);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + 1.9);
  }

  _playBansuriNote(freq, start, dur, amp) {
    const osc = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibG = this.ctx.createGain();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, start);
    osc.frequency.exponentialRampToValueAtTime(freq, start + 0.09);

    vib.frequency.value = 5.1;
    vibG.gain.value = freq * 0.007;
    vib.connect(vibG);
    vibG.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(amp, start + 0.16);
    gain.gain.setValueAtTime(amp * 0.9, start + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(start);
    vib.start(start);
    osc.stop(start + dur + 0.05);
    vib.stop(start + dur + 0.05);
  }

  setMusicMood(mood = 'exploration') {
    this.mood = mood;
  }

  setDialogueDuck(ducking) {
    this.duckFactor = ducking ? 0.28 : 1.0;
    this._syncGains();
  }

  applyVolumes(master, music, sfxOrMap = 0.8, paused = false) {
    if (typeof master === 'number') this.masterVolume = master;
    if (typeof music === 'number') this.musicVolume = music;
    if (typeof sfxOrMap === 'number') {
      this.sfxVolume = sfxOrMap;
    } else if (sfxOrMap && typeof sfxOrMap === 'object') {
      if (typeof sfxOrMap.sfxVolume === 'number') this.sfxVolume = sfxOrMap.sfxVolume;
      if (typeof sfxOrMap.vehicleVolume === 'number') this.vehicleVolume = sfxOrMap.vehicleVolume;
      if (typeof sfxOrMap.hornVolume === 'number') this.hornVolume = sfxOrMap.hornVolume;
      if (typeof sfxOrMap.environmentVolume === 'number') this.environmentVolume = sfxOrMap.environmentVolume;
      if (typeof sfxOrMap.dialogueVolume === 'number') this.dialogueVolume = sfxOrMap.dialogueVolume;
    }
    this.paused = !!paused;
    this._syncGains();
  }

  _syncGains() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const m = this.muted ? 0 : this.masterVolume;
    const musicLvl = this.paused ? 0.05 : 0.22 * this.duckFactor;
    const envLvl = this.paused ? 0.02 : 0.14;
    const sfxGate = this.paused ? 0 : 1;

    this.masterGain?.gain?.setTargetAtTime(m, t, 0.08);
    this.musicGain?.gain?.setTargetAtTime(this.musicVolume * musicLvl, t, 0.15);
    this.envGain?.gain?.setTargetAtTime(this.environmentVolume * envLvl, t, 0.12);
    this.vehicleGain?.gain?.setTargetAtTime(this.vehicleVolume * 0.45 * sfxGate, t, 0.08);
    this.hornGain?.gain?.setTargetAtTime(this.hornVolume * 0.65 * sfxGate, t, 0.05);
    this.dialogueGain?.gain?.setTargetAtTime(this.dialogueVolume * 0.75 * sfxGate, t, 0.06);
  }

  setMuted(muted, paused = false) {
    this.muted = !!muted;
    this.paused = !!paused;
    this._syncGains();
  }

  /**
   * Plays a distance-attenuated realistic horn matching car/bike/bus/truck class.
   */
  playHorn(vehicleType = 'car', distance = 0, pan = 0, isPlayer = false) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.paused) return false;
    if (distance > 95) return false;
    const nowPerf = performance.now();
    if (!isPlayer) {
      if (this._activeHorns >= 2 || nowPerf - this._lastAiHornTime < 1400) return false;
      this._lastAiHornTime = nowPerf;
    } else if (nowPerf - this._lastAiHornTime < 180) {
      return false;
    }

    const cls = resolveHornClass(vehicleType);
    const prof = HORN_PROFILES[cls] || HORN_PROFILES.car;
    const att = Math.max(0.02, 1 / (1 + (Math.max(0, distance) / 22) ** 1.55));
    const t0 = this.ctx.currentTime + 0.005;

    const triggerBlast = (start, dur, gainScale) => {
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(prof.filterHz, start);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.001, start);
      env.gain.linearRampToValueAtTime(prof.gain * att * gainScale, start + 0.018);
      env.gain.setValueAtTime(prof.gain * att * gainScale * 0.85, start + Math.max(0.03, dur - 0.04));
      env.gain.exponentialRampToValueAtTime(0.001, start + dur);

      let outNode = env;
      if (this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
        env.connect(panner);
        outNode = panner;
      }
      outNode.connect(this.hornGain);
      filt.connect(env);

      prof.freqs.forEach((f) => {
        const osc = this.ctx.createOscillator();
        osc.type = prof.wave;
        osc.frequency.setValueAtTime(f, start);
        osc.connect(filt);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      });
    };

    this._activeHorns++;
    triggerBlast(t0, prof.dur, 1.0);
    if (prof.doubleTap && isPlayer) {
      triggerBlast(t0 + prof.dur + 0.06, prof.dur * 0.9, 0.92);
    }
    const releaseMs = Math.round((prof.dur * (prof.doubleTap && isPlayer ? 2.2 : 1.1)) * 1000);
    setTimeout(() => {
      this._activeHorns = Math.max(0, this._activeHorns - 1);
    }, releaseMs);
    return true;
  }

  playTrainHorn(distance = 0, pan = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.paused) return false;
    if (distance > 165) return false;
    const nowPerf = performance.now();
    if (nowPerf - this._lastTrainHornTime < 3400) return false;
    this._lastTrainHornTime = nowPerf;

    const att = Math.max(0.035, 1 / (1 + (Math.max(0, distance) / 42) ** 1.45));
    const t0 = this.ctx.currentTime + 0.01;
    const chord = [277.18, 349.23, 415.3]; // Authentic Indian locomotive WAP-4/WAP-7 brass air-horn triad

    const blast = (start, dur, amp = 1.0) => {
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1380, start);
      filt.frequency.exponentialRampToValueAtTime(840, start + dur);
      filt.Q.value = 1.1;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.46 * att * amp, start + 0.055);
      g.gain.setValueAtTime(0.42 * att * amp, start + Math.max(0.08, dur - 0.14));
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);

      let outNode = g;
      if (this.ctx.createStereoPanner) {
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
        g.connect(panner);
        outNode = panner;
      }
      outNode.connect(this.hornGain);
      filt.connect(g);

      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq + (idx - 1) * 0.9, start);
        osc.connect(filt);
        osc.start(start);
        osc.stop(start + dur + 0.04);
      });

      // Breathy brass air valve hiss layer
      if (this._noiseBuf) {
        const air = this.ctx.createBufferSource();
        air.buffer = this._noiseBuf;
        const airFilt = this.ctx.createBiquadFilter();
        airFilt.type = 'bandpass';
        airFilt.frequency.value = 920;
        airFilt.Q.value = 1.5;
        const airG = this.ctx.createGain();
        airG.gain.setValueAtTime(0.001, start);
        airG.gain.linearRampToValueAtTime(0.11 * att * amp, start + 0.05);
        airG.gain.exponentialRampToValueAtTime(0.001, start + dur);
        air.connect(airFilt);
        airFilt.connect(airG);
        airG.connect(outNode === g ? this.hornGain : outNode);
        air.start(start);
        air.stop(start + dur + 0.04);
      }
    };

    blast(t0, 0.72, 1.0);
    blast(t0 + 0.88, 0.42, 0.9);
    return true;
  }

  playRailTrackClick(speed = 10, category = 'car') {
    if (!this.ctx || !this._noiseBuf || this.ctx.state !== 'running' || this.muted || this.paused) return false;
    const absSpd = Math.abs(speed);
    if (absSpd < 1.2) return false;
    const nowPerf = performance.now();
    if (nowPerf - this._lastRailClackTime < 85) return false;
    this._lastRailClackTime = nowPerf;

    const t0 = this.ctx.currentTime;
    const inten = Math.min(1, 0.25 + absSpd / 24);
    // 1. Hollow wooden/concrete sleeper thump
    const thump = this.ctx.createOscillator();
    const thumpG = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(category === 'bike' ? 148 : 112, t0);
    thump.frequency.exponentialRampToValueAtTime(48, t0 + 0.065);
    thumpG.gain.setValueAtTime(0.001, t0);
    thumpG.gain.linearRampToValueAtTime(0.18 * inten, t0 + 0.008);
    thumpG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.075);
    thump.connect(thumpG);
    thumpG.connect(this.vehicleGain);
    thump.start(t0);
    thump.stop(t0 + 0.085);

    // 2. Ballast gravel & rail seam crunch
    const grit = this.ctx.createBufferSource();
    grit.buffer = this._noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = category === 'bike' ? 1450 : 980;
    filt.Q.value = 1.4;
    const gG = this.ctx.createGain();
    gG.gain.setValueAtTime(0.001, t0);
    gG.gain.linearRampToValueAtTime(0.14 * inten, t0 + 0.01);
    gG.gain.exponentialRampToValueAtTime(0.001, t0 + 0.085);
    grit.connect(filt);
    filt.connect(gG);
    gG.connect(this.vehicleGain);
    grit.start(t0);
    grit.stop(t0 + 0.095);
    return true;
  }

  playBrakeScreech(intensity = 0.6) {
    if (!this.ctx || !this._noiseBuf || this.ctx.state !== 'running' || this.muted || this.paused) return false;
    const nowPerf = performance.now();
    if (nowPerf - this._lastBrakeScreechTime < 550) return false;
    this._lastBrakeScreechTime = nowPerf;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(2150, t0);
    filt.frequency.linearRampToValueAtTime(1650, t0 + 0.22);
    filt.Q.value = 5.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.085 * Math.max(0.2, Math.min(1, intensity)), t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.vehicleGain);
    src.start(t0);
    src.stop(t0 + 0.26);
    return true;
  }

  playAirBrake(distance = 0) {
    if (!this.ctx || !this._noiseBuf || this.ctx.state !== 'running' || this.muted || this.paused) return false;
    if (distance > 52) return false;
    const att = Math.max(0.03, 1 / (1 + (Math.max(0, distance) / 14) ** 1.6));
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(2600, t0);
    filt.frequency.exponentialRampToValueAtTime(950, t0 + 0.38);
    filt.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t0);
    g.gain.linearRampToValueAtTime(0.28 * att, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.4);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.vehicleGain);
    src.start(t0);
    src.stop(t0 + 0.42);
    return true;
  }

  playStationChime(distance = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.paused || distance > 75) return false;
    const nowPerf = performance.now();
    if (nowPerf - this._lastStationChimeTime < 18000) return false;
    this._lastStationChimeTime = nowPerf;
    const att = Math.max(0.08, 1 / (1 + (distance / 28) ** 1.4));
    const t0 = this.ctx.currentTime;
    [392.0, 493.88, 587.33].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const st = t0 + idx * 0.22;
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.16 * att, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.45);
      osc.connect(g);
      g.connect(this.dialogueGain);
      osc.start(st);
      osc.stop(st + 0.48);
    });
    return true;
  }

  updateEnvironment(dt, { timeMinutes = 720, isRaining = false, nearMarket = false, nearPark = false, nearStation = false, nearTraffic = false, drivingSpeed = 0 } = {}) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.paused) return;
    const t = this.ctx.currentTime;
    const envTargetSpeed = 280 + Math.min(480, Math.abs(drivingSpeed) * 14) + (nearTraffic ? 90 : 0);
    this._windFilter?.frequency?.setTargetAtTime(envTargetSpeed, t, 0.25);
    this._marketGain?.gain?.setTargetAtTime(nearMarket ? 0.24 : nearTraffic ? 0.08 : 0, t, 0.4);
    this._rainGain?.gain?.setTargetAtTime(isRaining ? 0.38 : 0, t, 0.35);

    // Daytime songbirds in parks, residential gardens & countryside
    const isDay = timeMinutes >= 360 && timeMinutes <= 1120;
    if (isDay && !isRaining) {
      this._birdCooldown -= dt;
      if (this._birdCooldown <= 0) {
        this._birdCooldown = nearPark ? 2.2 + Math.random() * 2.5 : 4.5 + Math.random() * 5.0;
        const chirpFreq = 2600 + Math.random() * 1400;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(chirpFreq, t);
        osc.frequency.exponentialRampToValueAtTime(chirpFreq * 1.28, t + 0.06);
        osc.frequency.exponentialRampToValueAtTime(chirpFreq * 0.92, t + 0.13);
        const amp = nearPark ? 0.07 : 0.04;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(amp, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
        osc.connect(g);
        g.connect(this.envGain);
        osc.start(t);
        osc.stop(t + 0.17);
      }
    }

    if (nearStation) {
      this.playStationChime(12);
    }

    if (isRaining && this._noiseBuf) {
      this._thunderCooldown -= dt;
      if (this._thunderCooldown <= 0) {
        this._thunderCooldown = 14 + Math.random() * 16;
        const src = this.ctx.createBufferSource();
        src.buffer = this._noiseBuf;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 95;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.35, t + 0.25);
        g.gain.exponentialRampToValueAtTime(0.001, t + 2.6);
        src.connect(filt);
        filt.connect(g);
        g.connect(this.envGain);
        src.start(t);
        src.stop(t + 2.7);
      }
    }
  }

  setCarEngine(active, speed = 0, category = 'car') {
    if (!this.ctx || !this._engineGain || !this._engineOsc) return;
    const t = this.ctx.currentTime;
    if (!active || this.muted || this.paused) {
      this._engineGain.gain.setTargetAtTime(0, t, 0.08);
      return;
    }
    const sp = Math.min(45, Math.abs(speed));
    const baseHz = category === 'bike' ? 68 : category === 'bus' || category === 'truck' ? 42 : 52;
    this._engineOsc.frequency.setTargetAtTime(baseHz + sp * 1.45, t, 0.08);
    this._engineFilter?.frequency?.setTargetAtTime(135 + sp * 3.2, t, 0.1);
    this._engineGain.gain.setTargetAtTime(0.065 + Math.min(0.09, sp * 0.0028), t, 0.1);
  }

  setCraftSound(active, speed = 50) {
    if (!this.ctx || !this._craftGain || !this._craftOsc) return;
    const t = this.ctx.currentTime;
    if (!active || this.muted || this.paused) {
      this._craftGain.gain.setTargetAtTime(0, t, 0.1);
      return;
    }
    this._craftOsc.frequency.setTargetAtTime(58 + Math.min(60, Math.abs(speed)) * 0.8, t, 0.12);
    this._craftGain.gain.setTargetAtTime(0.075, t, 0.12);
  }

  ding() {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.09);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g);
    g.connect(this.dialogueGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  cameraShutter() {
    if (!this.ctx || !this._noiseBuf || this.ctx.state !== 'running' || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    src.connect(g);
    g.connect(this.dialogueGain);
    src.start(t);
    src.stop(t + 0.08);
  }

  dispose() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
    this.setCarEngine(false, 0);
    this.setCraftSound(false, 0);
    try {
      this.ctx?.close?.();
    } catch {
      // Ignore close errors in headless environments
    }
    this.ctx = null;
  }
}
