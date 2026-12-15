export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.musicGain = null;
    this.ambienceGain = null;
    this.sfxGain = null;
    this.startedOnce = false;
    this.muted = false;
    this.masterVolume = 0.85;
    this.musicVolume = 0.55;
    this.sfxVolume = 0.8;
  }

  start() {
    // Never restart or layer duplicate ambient tracks when changing locations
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

      this.musicGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      // Master warm low-pass filter on soundtrack for soft open-world tone
      const warmFilter = this.ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 420;
      warmFilter.Q.value = 0.5;
      this.musicGain.connect(warmFilter);
      warmFilter.connect(this.ctx.destination);

      this.ambienceGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes(this.masterVolume, this.musicVolume, this.sfxVolume, false);

      // Single peaceful open-world warm ambient soundtrack (D-major / A-sus warm pad)
      const notes = [
        { freq: 146.83, type: 'sine', amp: 0.24, lfoFreq: 0.045 },
        { freq: 220.0, type: 'sine', amp: 0.16, lfoFreq: 0.062 },
        { freq: 277.18, type: 'triangle', amp: 0.09, lfoFreq: 0.038 },
        { freq: 329.63, type: 'sine', amp: 0.08, lfoFreq: 0.055 },
      ];
      notes.forEach(({ freq, type, amp, lfoFreq }) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.value = amp;

        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.value = lfoFreq;
        lfoGain.gain.value = amp * 0.42;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        lfo.start();

        osc.connect(gain);
        gain.connect(this.musicGain);
        osc.start();
      });

      // Gentle natural open-world wind & distant city atmosphere (filtered pink noise)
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
        data[i] = (b0 + b1 + b2 + white * 0.015) * 0.18;
      }

      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 300;
      windFilter.Q.value = 0.6;

      const windSwell = this.ctx.createOscillator();
      const windSwellGain = this.ctx.createGain();
      windSwell.frequency.value = 0.07;
      windSwellGain.gain.value = 90;
      windSwell.connect(windSwellGain);
      windSwellGain.connect(windFilter.frequency);
      windSwell.start();

      windSrc.connect(windFilter);
      windFilter.connect(this.ambienceGain);
      windSrc.start();
    } catch {
      // AudioContext may be blocked until user gesture
    }
  }

  applyVolumes(master, music, sfx, paused = false) {
    this.masterVolume = master;
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (this.musicGain) {
      const factor = paused ? 0.04 : 0.11;
      this.musicGain.gain.value = this.muted ? 0 : master * music * factor;
    }
    if (this.ambienceGain) {
      const ambFactor = paused ? 0.02 : 0.065;
      this.ambienceGain.gain.value = this.muted ? 0 : master * Math.max(music, sfx * 0.6) * ambFactor;
    }
    if (this.sfxGain) {
      this.sfxGain.gain.value = this.muted ? 0 : master * sfx;
    }
  }

  setMuted(muted, paused = false) {
    this.muted = muted;
    this.applyVolumes(this.masterVolume, this.musicVolume, this.sfxVolume, paused);
  }

  // Unwanted sawtooth vehicle buzzes & synth beeps intentionally silenced
  setCarEngine() { }

  setCraftSound() { }

  ding() { }

  cameraShutter() { }
}
