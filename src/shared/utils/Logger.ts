/**
 * Logger — Singleton
 *
 * PATTERN: Singleton via private constructor + static instance.
 * One logger across the whole app → consistent format,
 * swappable implementation (e.g., replace with winston).
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export class Logger {
  private static instance: Logger;
  private readonly isDev: boolean;

  private constructor() {
    this.isDev = process.env['NODE_ENV'] !== 'production';
  }

  static getInstance(): Logger {
    if (!Logger.instance) Logger.instance = new Logger();
    return Logger.instance;
  }

  private log(level: LogLevel, message: string, context?: unknown, error?: Error): void {
    const ts = new Date().toISOString();

    if (this.isDev) {
      const ctx = context ? ` ${JSON.stringify(context)}` : '';
      const err = error   ? ` | ${error.message}`         : '';
      const out = `[${ts}] ${level.toUpperCase().padEnd(5)} ${message}${ctx}${err}`;
      level === 'error' ? console.error(out) : console.log(out);
    } else {
      // Structured JSON for log aggregators (Datadog, CloudWatch, etc.)
      const entry = {
        ts, level, message,
        ...(context !== undefined && { context }),
        ...(error && { error: { name: error.name, message: error.message, stack: error.stack } }),
        pid: process.pid,
      };
      level === 'error' ? console.error(JSON.stringify(entry)) : console.log(JSON.stringify(entry));
    }
  }

  debug(message: string, context?: unknown): void {
    if (this.isDev) this.log('debug', message, context);
  }
  info(message:  string, context?: unknown): void { this.log('info',  message, context); }
  warn(message:  string, context?: unknown): void { this.log('warn',  message, context); }
  error(message: string, error?: Error, context?: unknown): void {
    this.log('error', message, context, error);
  }
}
