import { RingBuffer } from './RingBuffer.js';
import { LogLevel } from '../core/types.js';
import type { LogEntry } from '../core/types.js';

export { LogLevel };

export class Logger {
  private buffer: RingBuffer<LogEntry>;
  private level: LogLevel;
  private frameNumber = 0;

  constructor(level: LogLevel = LogLevel.INFO, capacity: number = 1000) {
    this.level = level;
    this.buffer = new RingBuffer<LogEntry>(capacity);
  }

  setLevel(level: LogLevel): void {
    this.level = level;
  }

  setFrameNumber(n: number): void {
    this.frameNumber = n;
  }

  debug(module: string, message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.DEBUG, module, message, context);
  }

  info(module: string, message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, module, message, context);
  }

  warn(module: string, message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.WARN, module, message, context);
  }

  error(module: string, message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.ERROR, module, message, context);
  }

  fatal(module: string, message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.FATAL, module, message, context);
  }

  getRecent(n: number): LogEntry[] {
    const all = this.buffer.toArray();
    return all.slice(-n);
  }

  filterByModule(module: string): LogEntry[] {
    return this.buffer.toArray().filter(e => e.module === module);
  }

  filterByLevel(level: LogLevel): LogEntry[] {
    return this.buffer.toArray().filter(e => e.level === level);
  }

  filterByTimeRange(start: number, end: number): LogEntry[] {
    return this.buffer.toArray().filter(e => e.timestamp >= start && e.timestamp <= end);
  }

  export(): string {
    return JSON.stringify(this.buffer.toArray());
  }

  clear(): void {
    this.buffer.clear();
  }

  private log(level: LogLevel, module: string, message: string, context?: Record<string, unknown>): void {
    if (level < this.level) return;

    const entry: LogEntry = {
      timestamp: Date.now(),
      level,
      module,
      message,
      context,
      frameNumber: this.frameNumber,
    };

    this.buffer.push(entry);
  }
}