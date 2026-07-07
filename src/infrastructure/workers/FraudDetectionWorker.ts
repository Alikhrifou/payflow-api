/**
 * Fraud Detection Worker Thread
 *
 * ═══════════════════════════════════════════════════════════════
 *  WORKER THREADS
 * ═══════════════════════════════════════════════════════════════
 *
 * Node.js is single-threaded. CPU-intensive work (ML inference,
 * encryption, image processing) BLOCKS the event loop — all other
 * requests wait while the CPU spins.
 *
 * Worker Threads run in a SEPARATE V8 instance with their own
 * event loop, on a different CPU core. They communicate with the
 * main thread via message passing (postMessage / on('message')).
 *
 * MAIN THREAD:
 *   worker.postMessage(input)     ← send work
 *   worker.on('message', result)  ← receive result
 *
 * WORKER THREAD (this file):
 *   parentPort.on('message', input) ← receive work
 *   parentPort.postMessage(result)  ← send result
 *
 * No shared memory (by default) → no race conditions.
 * SharedArrayBuffer + Atomics available if you need shared state.
 * ═══════════════════════════════════════════════════════════════
 */

import { workerData, parentPort } from 'worker_threads';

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

function runFraudCheck(input: FraudCheckInput): FraudCheckResult {
  const start     = Date.now();
  let   riskScore = 0;

  // Rule 1: High-value payments are higher risk
  if      (input.amount > 100_000_00) riskScore += 40;  // > $100,000
  else if (input.amount >  10_000_00) riskScore += 20;  // > $10,000

  // Rule 2: Simulate CPU-intensive pattern matching
  // THIS is why we use a worker thread — this loop blocks execution.
  // On the main thread it would prevent handling other requests.
  const deadline = Date.now() + 5; // 5ms of simulated CPU work
  while (Date.now() < deadline) {
    Math.sqrt(Math.random() * 1_000_000);
  }

  // Rule 3: Simulate probabilistic fraud scoring (2% flag rate)
  if (Math.random() < 0.02) riskScore += 60;

  const isSuspicious = riskScore >= 60;

  return {
    paymentId:   input.paymentId,
    isSuspicious,
    reason:      isSuspicious ? 'Risk score threshold exceeded' : undefined,
    riskScore,
    durationMs:  Date.now() - start,
  };
}

// Entry point when running as a worker thread
if (parentPort) {
  parentPort.on('message', (input: FraudCheckInput) => {
    const result = runFraudCheck(input);
    parentPort!.postMessage(result);
  });
} else if (workerData) {
  // Called with initial workerData (alternative usage)
  parentPort?.postMessage(runFraudCheck(workerData as FraudCheckInput));
}
