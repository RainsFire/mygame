export enum AnimationLoopMode {
  ONCE = 'once',
  LOOP = 'loop',
  PING_PONG = 'pingPong',
}

export enum TweenEaseType {
  LINEAR = 'linear',
  QUAD_IN = 'quadIn',
  QUAD_OUT = 'quadOut',
  CUBIC_IN = 'cubicIn',
  CUBIC_OUT = 'cubicOut',
  ELASTIC = 'elastic',
  BOUNCE = 'bounce',
}

export interface AnimationFrame {
  srcX: number;
  srcY: number;
  width: number;
  height: number;
  duration: number;
}

export interface TweenConfig {
  target: object;
  properties: Record<string, number>;
  duration: number;
  ease?: TweenEaseType;
  loop?: AnimationLoopMode;
  delay?: number;
  onComplete?: () => void;
  onUpdate?: (progress: number) => void;
}

export interface AnimationState {
  currentAnimation: string | null;
  currentFrame: number;
  frameTime: number;
  isPlaying: boolean;
  loopCount: number;
  speed: number;
  isFinished: boolean;
}
