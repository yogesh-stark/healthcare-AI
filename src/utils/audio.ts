class SentinelAudioEngine {
  private ctx: AudioContext | null = null;
  private sirenTimer: ReturnType<typeof setInterval> | null = null;
  private activeOscillators: OscillatorNode[] = [];
  private isPlayingSiren = false;
  private unlocked = false;
  private volume = 0.45;
  private muted = false;

  public async unlock(): Promise<boolean> {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.unlocked = this.ctx.state === 'running';
      return this.unlocked;
    } catch {
      return false;
    }
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (m) {
      this.stopSiren();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isSirenActive(): boolean {
    return this.isPlayingSiren;
  }

  private playTone(freqStart: number, freqEnd: number, durationSec: number, type: OscillatorType = 'sine', gainScale = 1): void {
    if (!this.ctx || !this.unlocked || this.muted || this.volume <= 0.01) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.linearRampToValueAtTime(freqEnd, now + durationSec);

      const peak = Math.min(0.45, this.volume * 0.42 * gainScale);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);

      this.activeOscillators.push(osc);
      osc.onended = () => {
        this.activeOscillators = this.activeOscillators.filter((o) => o !== osc);
      };
    } catch {
      // Ignore Web Audio transient errors
    }
  }

  public async playTestSound(): Promise<boolean> {
    const ok = await this.unlock();
    if (!ok) return false;
    this.playTone(523.25, 659.25, 0.16, 'triangle', 0.8);
    setTimeout(() => {
      this.playTone(659.25, 783.99, 0.22, 'triangle', 0.8);
    }, 170);
    return true;
  }

  public async playHighBeep(): Promise<void> {
    if (this.muted) return;
    const ok = await this.unlock();
    if (!ok) return;
    this.playTone(660, 660, 0.14, 'sine', 0.65);
    setTimeout(() => {
      this.playTone(580, 580, 0.16, 'sine', 0.55);
    }, 190);
  }

  public async playRecoveryChime(): Promise<void> {
    if (this.muted) return;
    const ok = await this.unlock();
    if (!ok) return;
    this.playTone(523.25, 523.25, 0.12, 'sine', 0.65);
    setTimeout(() => this.playTone(659.25, 659.25, 0.14, 'sine', 0.65), 110);
    setTimeout(() => this.playTone(783.99, 1046.5, 0.26, 'sine', 0.7), 230);
  }

  public async startCriticalSiren(): Promise<boolean> {
    if (this.muted) return false;
    const ok = await this.unlock();
    if (!ok) return false;
    if (this.isPlayingSiren) return true;

    this.isPlayingSiren = true;
    const pulse = () => {
      if (!this.isPlayingSiren || this.muted) return;
      this.playTone(780, 1060, 0.36, 'sawtooth', 0.55);
      setTimeout(() => {
        if (this.isPlayingSiren && !this.muted) {
          this.playTone(1060, 720, 0.36, 'sawtooth', 0.5);
        }
      }, 390);
    };

    pulse();
    this.sirenTimer = setInterval(pulse, 1100);
    return true;
  }

  public stopSiren(): void {
    this.isPlayingSiren = false;
    if (this.sirenTimer) {
      clearInterval(this.sirenTimer);
      this.sirenTimer = null;
    }
    for (const osc of this.activeOscillators) {
      try {
        osc.stop();
      } catch {
        // Ignore already-stopped oscillator
      }
    }
    this.activeOscillators = [];
  }
}

export const audioEngine = new SentinelAudioEngine();
