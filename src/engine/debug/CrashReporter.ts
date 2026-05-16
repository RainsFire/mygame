import type { CrashReportData } from './types.js';

interface CrashReportInternal extends CrashReportData {
  context?: Record<string, unknown>;
}

export interface CrashReporterConfig {
  maxReports?: number;
}

export class CrashReporter {
  private reports: CrashReportInternal[] = [];
  private maxReports: number;

  get reportCount() { return this.reports.length; }

  constructor(config?: CrashReporterConfig) {
    this.maxReports = config?.maxReports ?? 20;
  }

  capture(error: Error | { code: string; message: string; stack: string }, context?: Record<string, unknown>): CrashReportData {
    const report: CrashReportInternal = {
      id: this.generateId(),
      timestamp: Date.now(),
      error: {
        code: 'code' in error ? error.code : 'RUNTIME_ERROR',
        message: error.message,
        stack: error.stack ?? '',
      },
      recentLogs: [],
      context,
    };

    this.reports.push(report);
    while (this.reports.length > this.maxReports) {
      this.reports.shift();
    }

    return report;
  }

  getLastCrash(): CrashReportData | null {
    return this.reports.length > 0 ? this.reports[this.reports.length - 1] : null;
  }

  getReports(): CrashReportData[] {
    return [...this.reports];
  }

  getReport(id: string): CrashReportData | null {
    return this.reports.find(r => r.id === id) ?? null;
  }

  clear(): void {
    this.reports = [];
  }

  private generateId(): string {
    return `crash-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  }
}
