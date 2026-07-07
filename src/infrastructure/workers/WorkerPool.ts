/**
 * Worker Thread Pool
 *
 * ═══════════════════════════════════════════════════════════════
 *  WHY A POOL?
 * ═══════════════════════════════════════════════════════════════
 *
 * Creating a new Worker takes ~10–20ms (V8 startup).
 * Creating one per request would add 10ms to every payment.
 *
 * A pool keeps N workers ALIVE and reuses them:
 *   1. Request arrives → take an idle worker
 *   2. No idle worker → queue the request
 *   3. Worker finishes → give it the next queued request OR mark idle
 *
 * Pool size = CPU cores - 1 (leave one core for the main event loop)
 *
 * TYPESCRIPT CONCEPTS:
 *   - Generic callback type
 *   - Promise wrapping an event-driven API
 *   - Queue data structure
 * ═══════════════════════════════════════════════════════════════
 */

import { Worker }     from 'worker_threads';
import * as os        from 'os';
import * as path      from 'path';
import { Logger }     from '../../shared/utils/Logger';

interface FraudCheckInput {
  paymentId: string;
  amount:    number;
  currency:  string;
}

interface FraudCheckResult {
  paymentId:    string;
  isSuspicious: boolean;
  reason?:      string;
  riskScore:    number;
  durationMs:   number;
}

interface PendingTask {
  input:   FraudCheckInput;
  resolve: (result: FraudCheckResult) => void;
  reject:  (error: Error) => void;
}

export class WorkerPool {
  private readonly workers: Worker[]     = [];
  private readonly idle:    Worker[]     = [];
  private readonly queue:   PendingTask[] = [];
  private readonly poolSize: number;
  private readonly logger = Logger.getInstance();

  constructor() {
    // Leave one core for the main thread / OS
    this.poolSize = Math.max(1, os.cpus().length - 1);
  }

  async initialize(): Promise<void> {
    // __dirname will be 'dist/infrastructure/workers' after compilation
    const workerFile = path.resolve(__dirname, 'FraudDetectionWorker.js');

    for (let i = 0; i < this.poolSize; i++) {
      const worker = new Worker(workerFile);
      this.workers.push(worker);
      this.idle.push(worker);
    }

    this.logger.info(`WorkerPool ready`, { size: this.poolSize });
  }

  // Public API: returns a Promise that resolves with the fraud check result
  runFraudCheck(input: FraudCheckInput): Promise<FraudCheckResult> {
    return new Promise<FraudCheckResult>((resolve, reject) => {
      const task: PendingTask = { input, resolve, reject };
      const worker = this.idle.shift(); // Take an idle worker

      if (worker) {
        this.runTask(worker, task);
      } else {
        // All workers busy — queue the task
        this.queue.push(task);
      }
    });
  }

  private runTask(worker: Worker, task: PendingTask): void {
    const onMessage = (result: FraudCheckResult) => {
      worker.removeListener('message', onMessage);
      worker.removeListener('error',   onError);
      task.resolve(result);
      this.releaseWorker(worker);
    };

    const onError = (error: Error) => {
      worker.removeListener('message', onMessage);
      worker.removeListener('error',   onError);
      task.reject(error);
      this.releaseWorker(worker);
    };

    worker.once('message', onMessage);
    worker.once('error',   onError);
    worker.postMessage(task.input);
  }

  private releaseWorker(worker: Worker): void {
    const next = this.queue.shift();
    if (next) {
      this.runTask(worker, next); // Immediately process queued task
    } else {
      this.idle.push(worker);     // Return to idle pool
    }
  }

  async shutdown(): Promise<void> {
    await Promise.all(this.workers.map((w) => w.terminate()));
    this.logger.info('WorkerPool shut down');
  }
}
