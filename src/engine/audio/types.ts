export enum AudioState {
  STOPPED = 'stopped',
  PLAYING = 'playing',
  PAUSED = 'paused',
}

export interface AudioChannelState {
  id: string;
  name: string;
  state: AudioState;
  volume: number;
  loop: boolean;
  position: number;
  duration: number;
  fadeTarget: number | null;
  fadeSpeed: number;
}