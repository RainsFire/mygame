export enum CameraMode {
  FOLLOW = 'follow',
  FIXED = 'fixed',
}

export interface CameraConfig {
  type: CameraMode;
  target?: string;
  offset?: [number, number, number];
  smoothness?: number;
  fov?: number;
  near?: number;
  far?: number;
  zoom?: number;
}

export interface CameraState {
  position: [number, number, number];
  targetPosition: [number, number, number];
  rotation: [number, number, number, number];
  zoom: number;
  shakeOffset: [number, number];
  shakeIntensity: number;
  shakeDuration: number;
  followTarget: string | null;
}
