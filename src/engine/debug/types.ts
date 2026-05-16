import type { LogEntry, LogLevel } from '../core/types.js';

export interface DebugState {
  showColliders: boolean;
  showFPS: boolean;
  showProfiler: boolean;
  inspectedEntity: string | null;
}

export interface PerformanceAlertEvent {
  type: 'fps_low' | 'memory_high' | 'frame_spike';
  value: number;
  threshold: number;
  frameNumber: number;
  suggestion: string;
}

export interface CrashReportData {
  id: string;
  timestamp: number;
  error: { code: string; message: string; stack: string };
  recentLogs: LogEntry[];
  context?: Record<string, unknown>;
}

export interface DebugAPI {
  getLogs(filter?: { module?: string; level?: LogLevel; limit?: number }): LogEntry[];
  inspectEntity(id: string): Record<string, unknown> | null;
  screenshot(): string;
  avgColor(): [number, number, number];
  pixelAt(x: number, y: number): [number, number, number, number];
  setDebugFlags(flags: Partial<DebugState>): void;
}