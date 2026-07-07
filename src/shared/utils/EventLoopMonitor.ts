/**
 * Event Loop Monitor
 *
 * ═══════════════════════════════════════════════════════════════
 *  UNDERSTANDING THE NODE.JS EVENT LOOP
 * ═══════════════════════════════════════════════════════════════
 *
 * Node.js is SINGLE-THREADED. The event loop processes tasks in phases:
 *
 *   1. Timers         — setTimeout / setInterval callbacks
 *   2. I/O callbacks  — network / disk results
 *   3. Idle / Prepare — internal Node.js use
 *   4. Poll           — wait for new I/O events
 *   5. Check          — setImmediate callbacks
 *   6. Close callbacks
 *
 * "Event loop lag" = delay between scheduling a setImmediate and
 * when it actually runs. If your code blocks with CPU work,
 * ALL other requests wait. That's why:
 *
 *   CPU work → Worker Thread (see WorkerPool.ts)
 *   I/O work → async/await (Node handles it without blocking)
 *
 * This monitor samples lag every second and warns when it's high.
 * ═══════════════════════════════════════════════════════════════
 */

import { Logger } from './Logger';

export class EventLoopMonitor {
  private static running = false;
  private static readonly SAMPLE_MS    = 1_000;
  private static readonly LAG_WARN_MS  = 100;
  private static readonly HEAP_WARN_MB = 512;
  private static readonly logger       = Logger.getInstance();

  static start(): void {
    if (this.running) return;
    this.running = true;

    const measure = () => {
      // Record the time BEFORE yielding to the event loop
      const start = process.hrtime.bigint();

      setImmediate(() => {
        // By the time this runs, at least one full event loop iteration passed.
        // Delay = event loop lag (in nanoseconds → converted to ms)
        const lagMs = Number(process.hrtime.bigint() - start) / 1_000_000;

        if (lagMs > this.LAG_WARN_MS) {
          this.logger.warn(`⚠ Event loop lag: ${lagMs.toFixed(2)}ms`, {
            tip: 'CPU-heavy work should run in Worker Threads (see WorkerPool.ts)',
          });
        }

        const heapMB = process.memoryUsage().heapUsed / 1024 / 1024;
        if (heapMB > this.HEAP_WARN_MB) {
          this.logger.warn(`⚠ High heap usage: ${heapMB.toFixed(2)}MB`, {
            tip: 'Consider streaming large datasets instead of loading them into memory',
          });
        }

        if (this.running) {
          // .unref() → this timer won't prevent process exit
          setTimeout(measure, this.SAMPLE_MS).unref();
        }
      });
    };

    measure();
    this.logger.info('Event loop monitor started');
  }

  static stop(): void {
    this.running = false;
  }
}
