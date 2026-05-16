export interface KeyEvent {
  key: string;
  code: string;
  pressed: boolean;
  repeat?: boolean;
  alt?: boolean;
  ctrl?: boolean;
  shift?: boolean;
}

export interface TouchPoint {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
}

export interface TouchEvent {
  type: 'start' | 'move' | 'end';
  touches: TouchPoint[];
  touchCount: number;
}

export interface JoystickEvent {
  x: number;
  y: number;
  magnitude: number;
  isActive: boolean;
}
