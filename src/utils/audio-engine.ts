/**
 * Web Audio API retro synthesizer for PokéDeck
 * Generates chiptune-style sounds: footsteps, menu blips, encounters, battle music loop
 */

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicOscillators: OscillatorNode[] = [];
  private musicPlaying = false;
  private muted = false;

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.3;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  private getMaster(): GainNode {
    this.getCtx();
    return this.masterGain!;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.value = muted ? 0 : 0.3;
    }
  }

  /** Short square wave blip */
  playBlip(frequency = 880, duration = 0.08) {
    if (this.muted) return;
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.getMaster());
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  }

  /** Menu selection sound */
  playMenuSelect() {
    this.playBlip(1200, 0.05);
    setTimeout(() => this.playBlip(1600, 0.05), 50);
  }

  /** Menu move sound */
  playMenuMove() {
    this.playBlip(800, 0.04);
  }

  /** Footstep sound */
  playFootstep() {
    if (this.muted) return;
    const ctx = this.getCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.value = 150 + Math.random() * 50;
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(this.getMaster());
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.1);
  }

  /** Encounter jingle */
  playEncounter() {
    const notes = [523, 659, 784, 1047, 784, 659, 523];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playBlip(freq, 0.12), i * 100);
    });
  }

  /** Battle hit sound */
  playHit() {
    if (this.muted) return;
    const ctx = this.getCtx();

    // Noise burst
    const bufferSize = ctx.sampleRate * 0.15;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.15;
    noise.connect(gain);
    gain.connect(this.getMaster());
    noise.start();
  }

  /** Victory jingle */
  playVictory() {
    const melody = [
      { freq: 523, dur: 0.15 },
      { freq: 659, dur: 0.15 },
      { freq: 784, dur: 0.15 },
      { freq: 1047, dur: 0.3 },
      { freq: 880, dur: 0.15 },
      { freq: 1047, dur: 0.4 },
    ];
    let time = 0;
    melody.forEach(({ freq, dur }) => {
      setTimeout(() => this.playBlip(freq, dur), time * 1000);
      time += dur + 0.05;
    });
  }

  /** Simple chiptune loop — plays a repeating melody */
  startMusic() {
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this._playMusicLoop();
  }

  private async _playMusicLoop() {
    // A simple 8-bar chiptune melody loosely inspired by Pokémon field themes
    const melody = [
      // Bar 1-2
      392, 440, 494, 523, 494, 440, 392, 330,
      // Bar 3-4
      294, 330, 392, 440, 523, 494, 440, 392,
      // Bar 5-6
      523, 587, 659, 587, 523, 494, 440, 392,
      // Bar 7-8
      440, 494, 523, 587, 523, 440, 392, 330,
    ];

    const tempo = 180; // ms per note
    let noteIndex = 0;

    const playNext = () => {
      if (!this.musicPlaying) return;
      this.playBlip(melody[noteIndex % melody.length], 0.12);
      noteIndex++;
      setTimeout(playNext, tempo);
    };

    playNext();
  }

  stopMusic() {
    this.musicPlaying = false;
    this.musicOscillators.forEach((o) => {
      try { o.stop(); } catch { /* already stopped */ }
    });
    this.musicOscillators = [];
  }

  /** Level up sound */
  playLevelUp() {
    const notes = [523, 587, 659, 784, 880, 1047];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playBlip(freq, 0.1), i * 80);
    });
  }

  destroy() {
    this.stopMusic();
    this.ctx?.close();
    this.ctx = null;
  }
}

// Singleton
export const audioEngine = new AudioEngine();
