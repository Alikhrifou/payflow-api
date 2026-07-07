/**
 * Cluster Setup
 *
 * ═══════════════════════════════════════════════════════════════
 *  CLUSTER vs WORKER THREADS
 * ═══════════════════════════════════════════════════════════════
 *
 * Worker Threads: same process, shared memory, for CPU tasks
 * Cluster:        SEPARATE processes, separate memory, for HTTP scaling
 *
 * Cluster forks N COPIES of the entire Node.js app (one per CPU core).
 * The OS distributes incoming TCP connections across them using
 * round-robin (Linux) or a load balancer (Windows).
 *
 * Each worker process:
 *   - Has its own event loop
 *   - Has its own memory heap
 *   - Handles HTTP requests independently
 *   - Crash in one worker → master restarts it
 *
 * Result on a 4-core machine: 4× more concurrent HTTP requests.
 *
 * NOTE: Because workers are separate processes, you CANNOT use
 * in-memory state for shared data (sessions, rate limiting).
 * Use Redis for shared state across cluster workers.
 * ═══════════════════════════════════════════════════════════════
 */

import cluster from 'cluster';
import * as os  from 'os';
import { Logger } from '../../shared/utils/Logger';

const logger = Logger.getInstance();

export function setupCluster(startWorker: () => void): void {
  if (cluster.isPrimary) {
    const numCPUs = os.cpus().length;
    logger.info(`Primary PID ${process.pid} — forking ${numCPUs} workers`);

    for (let i = 0; i < numCPUs; i++) cluster.fork();

    cluster.on('exit', (worker, code, signal) => {
      logger.warn(`Worker PID ${worker.process.pid} died`, { code, signal });
      logger.info('Restarting worker...');
      cluster.fork(); // Auto-restart
    });

    cluster.on('online', (worker) => {
      logger.info(`Worker PID ${worker.process.pid} is online`);
    });
  } else {
    // This code runs in EACH worker process
    logger.info(`Worker PID ${process.pid} starting`);
    startWorker();
  }
}
