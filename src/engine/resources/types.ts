export enum ResourceLoadState {
  UNLOADED = 'unloaded',
  LOADING = 'loading',
  LOADED = 'loaded',
  ERROR = 'error',
  UNLOADING = 'unloading',
}

export interface ResourceState {
  name: string;
  url: string;
  state: ResourceLoadState;
  type: 'texture' | 'audio' | 'json' | 'atlas';
  refCount: number;
  memoryBytes: number;
  lastAccessTime: number;
  error: string | null;
}

export interface ResourceLoadEvent {
  name: string;
  type: 'texture' | 'audio' | 'json' | 'atlas';
  success: boolean;
  error?: string | null;
  duration?: number;
  memoryBytes?: number;
}
