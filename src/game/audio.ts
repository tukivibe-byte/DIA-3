const MUSIC_URL = '/assets/aistudio/Alexander_Rybak_-_Fairytale_35ed6aa9.mp3';

class SoundManager {
  private bgm: HTMLAudioElement | null = null;
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private musicStarted: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const savedMute = window.localStorage.getItem('adviento_muted');
      this.muted = savedMute === 'true';
    }
  }

  private ensureAudioContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public initMusic(): void {
    if (typeof window === 'undefined') return;
    if (!this.bgm) {
      this.bgm = new Audio(MUSIC_URL);
      this.bgm.loop = true;
      this.bgm.volume = 0.38;
      this.bgm.preload = 'auto';
    }
    this.bgm.muted = this.muted;
    if (!this.muted && !this.musicStarted) {
      this.bgm
        .play()
        .then(() => {
          this.musicStarted = true;
        })
        .catch(() => {
          // Will retry on next user interaction
        });
    } else if (!this.muted && this.bgm.paused) {
      this.bgm.play().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('adviento_muted', String(this.muted));
    }
    if (this.bgm) {
      this.bgm.muted = this.muted;
      if (!this.muted && this.bgm.paused) {
        this.bgm.play().then(() => {
          this.musicStarted = true;
        }).catch(() => {});
      }
    } else if (!this.muted) {
      this.initMusic();
    }
    return this.muted;
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0
  ): void {
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playJump(): void {
    this.tone(290, 580, 0.14, 'triangle', 0.09);
  }

  public playMagicCast(): void {
    this.tone(640, 1180, 0.16, 'sine', 0.09);
    this.tone(920, 1420, 0.14, 'triangle', 0.05, 0.03);
  }

  public playSwordSlash(): void {
    this.tone(420, 140, 0.12, 'sawtooth', 0.06);
    this.tone(760, 260, 0.08, 'triangle', 0.04);
  }

  public playCatScratch(): void {
    this.tone(980, 520, 0.08, 'triangle', 0.045);
    this.tone(1120, 680, 0.07, 'sine', 0.035, 0.04);
  }

  public playEnemyHit(): void {
    this.tone(210, 85, 0.11, 'square', 0.06);
  }

  public playPlayerHurt(): void {
    this.tone(240, 95, 0.28, 'sawtooth', 0.1);
    this.tone(175, 70, 0.3, 'triangle', 0.09, 0.04);
  }

  public playHeal(): void {
    this.tone(523.25, 523.25, 0.18, 'sine', 0.08, 0);
    this.tone(659.25, 659.25, 0.2, 'sine', 0.08, 0.08);
    this.tone(783.99, 1046.5, 0.28, 'sine', 0.09, 0.16);
  }

  public playCheckpoint(): void {
    this.tone(587.33, 587.33, 0.16, 'triangle', 0.08, 0);
    this.tone(739.99, 739.99, 0.18, 'triangle', 0.08, 0.09);
    this.tone(880, 1174.66, 0.32, 'sine', 0.09, 0.18);
  }

  public playBossRoar(): void {
    this.tone(130, 52, 0.45, 'sawtooth', 0.1);
    this.tone(98, 44, 0.5, 'triangle', 0.09, 0.05);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.02, 0.26, 'triangle', 0.09, idx * 0.11);
    });
  }

  public playSpecialCast(): void {
    this.tone(440, 880, 0.22, 'triangle', 0.09, 0);
    this.tone(659.25, 1318.5, 0.24, 'sine', 0.08, 0.05);
    this.tone(987.77, 1567.98, 0.3, 'sine', 0.08, 0.1);
  }

  public playGabrielDown(): void {
    this.tone(190, 68, 0.36, 'sawtooth', 0.09, 0);
    this.tone(140, 52, 0.42, 'triangle', 0.09, 0.06);
  }

  public playCatRescue(): void {
    this.tone(880, 1240, 0.14, 'triangle', 0.08, 0);
    this.tone(1046.5, 1396.9, 0.18, 'sine', 0.08, 0.09);
    this.tone(1318.5, 1567.98, 0.22, 'sine', 0.07, 0.18);
  }

  public playAegisBlast(): void {
    this.tone(220, 440, 0.25, 'triangle', 0.09, 0);
    this.tone(523.25, 1046.5, 0.28, 'sine', 0.08, 0.04);
    this.tone(783.99, 1567.98, 0.32, 'sine', 0.07, 0.09);
  }
}

export const soundManager = new SoundManager();
