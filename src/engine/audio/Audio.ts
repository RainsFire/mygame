import { AudioState } from './types.js';
import type { AudioChannelState } from './types.js';

export class AudioChannel {
  readonly id: string;
  private _state: AudioState = AudioState.STOPPED;
  private _volume = 1;
  private _loop = false;
  private _position = 0;
  private _duration = 0;
  private _fadeTarget: number | null = null;
  private _fadeSpeed = 0;

  get state() { return this._state; }
  get volume() { return this._volume; }
  get loop() { return this._loop; }
  get position() { return this._position; }
  get duration() { return this._duration; }
  get fadeTarget() { return this._fadeTarget; }
  get fadeSpeed() { return this._fadeSpeed; }

  constructor(id: string) {
    this.id = id;
  }

  play(): void {
    this._state = AudioState.PLAYING;
    this._position = 0;
  }

  pause(): void {
    if (this._state === AudioState.PLAYING) {
      this._state = AudioState.PAUSED;
    }
  }

  stop(): void {
    this._state = AudioState.STOPPED;
    this._position = 0;
    this._fadeTarget = null;
  }

  resume(): void {
    if (this._state === AudioState.PAUSED) {
      this._state = AudioState.PLAYING;
    }
  }

  setVolume(v: number): void {
    this._volume = Math.max(0, Math.min(1, v));
  }

  setLoop(loop: boolean): void {
    this._loop = loop;
  }

  fadeTo(target: number, duration: number): void {
    this._fadeTarget = Math.max(0, Math.min(1, target));
    this._fadeSpeed = duration > 0 ? Math.abs(this._volume - this._fadeTarget) / duration : 0;
  }

  update(dt: number): void {
    if (this._state === AudioState.PLAYING) {
      this._position += dt;
    }

    if (this._fadeTarget !== null) {
      const diff = this._fadeTarget - this._volume;
      const step = this._fadeSpeed * dt;
      if (Math.abs(diff) <= step) {
        this._volume = this._fadeTarget;
        this._fadeTarget = null;
      } else {
        this._volume += Math.sign(diff) * step;
      }
      this._volume = Math.max(0, Math.min(1, this._volume));
    }
  }

  _simulatePosition(pos: number): void {
    this._position = pos;
  }

  getState(): AudioChannelState {
    return {
      id: this.id,
      name: this.id,
      state: this._state,
      volume: this._volume,
      loop: this._loop,
      position: this._position,
      duration: this._duration,
      fadeTarget: this._fadeTarget,
      fadeSpeed: this._fadeSpeed,
    };
  }
}

export class AudioManager {
  private channels = new Map<string, AudioChannel>();
  private _masterVolume = 1;

  get masterVolume() { return this._masterVolume; }
  get channelCount() { return this.channels.size; }

  setMasterVolume(v: number): void {
    this._masterVolume = Math.max(0, Math.min(1, v));
  }

  createChannel(id: string): AudioChannel {
    const ch = new AudioChannel(id);
    this.channels.set(id, ch);
    return ch;
  }

  getChannel(id: string): AudioChannel | null {
    return this.channels.get(id) ?? null;
  }

  removeChannel(id: string): void {
    this.channels.delete(id);
  }

  update(dt: number): void {
    for (const ch of this.channels.values()) {
      ch.update(dt);
    }
  }

  stopAll(): void {
    for (const ch of this.channels.values()) {
      ch.stop();
    }
  }

  pauseAll(): void {
    for (const ch of this.channels.values()) {
      ch.pause();
    }
  }

  resumeAll(): void {
    for (const ch of this.channels.values()) {
      ch.resume();
    }
  }

  clear(): void {
    this.channels.clear();
  }
}
