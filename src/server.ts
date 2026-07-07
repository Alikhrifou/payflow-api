/**
 * Server Entry Point
 *
 * Startup sequence for each worker process:
 *   1. Connect to PostgreSQL
 *   2. Wire the DI container (repositories, services, use cases)
 *   3. Start RabbitMQ consumers (PaymentConsumer, WebhookConsumer)
 *   4. Start HTTP server
 *   5. Start event loop monitor
 *   6. Register graceful shutdown handlers
 *
 * CLUSTER_MODE=true → setupCluster() forks N workers (one per CPU core)
 * CLUSTER_MODE=false → single process (for development)
 *
 * GRACEFUL SHUTDOWN:
 *   On SIGTERM/SIGINT:
 *     1. Stop accepting new HTTP connections
 *     2. Wait for in-flight requests to complete
 *     3. Close DB / Redis / RabbitMQ connections
 *     4. Exit cleanly
 */

import 'reflect-metadata';
import 'dotenv/config';
import { setupCluster }     from './infrastructure/cluster/ClusterSetup';
import { Logger }           from './shared/utils/Logger';
import { EventLoopMonitor } from './shared/utils/EventLoopMonitor';

const logger = Logger.getInstance();

async function startWorker(): Promise<void> {
  // Dynamic imports so each cluster worker initializes its own connections
  const { DatabaseConnection } = await import('./infrastructure/database/DatabaseConnection');
  const { setupContainer }     = await import('./container/Container');
  const { createApp }          = await import('./app');
  const { PaymentConsumer }    = await import('./infrastructure/queue/consumers/PaymentConsumer');
  const { WebhookConsumer }    = await import('./infrastructure/queue/consumers/WebhookConsumer');
  const { container }          = await import('tsyringe');
  const { TOKENS }             = await import('./container/tokens');

  try {
    // ── 1. Database ──────────────────────────────────────────────────
    const dataSource = await DatabaseConnection.getConnection();

    // ── 2. DI Container ──────────────────────────────────────────────
    await setupContainer(dataSource);

    // ── 3. Queue Consumers ───────────────────────────────────────────
    const paymentRepo     = container.resolve(TOKENS.PaymentRepository)     as any;
    const transactionRepo = container.resolve(TOKENS.TransactionRepository) as any;
    const webhookRepo     = container.resolve(TOKENS.WebhookRepository)     as any;
    const eventEmitter    = container.resolve(TOKENS.EventEmitter)          as any;
    const workerPool      = container.resolve(TOKENS.WorkerPool)            as any;

    const paymentConsumer = new PaymentConsumer(
      paymentRepo, transactionRepo, eventEmitter, workerPool,
    );
    await paymentConsumer.start();

    const webhookConsumer = new WebhookConsumer(webhookRepo);
    await webhookConsumer.start();

    // ── 4. HTTP Server ───────────────────────────────────────────────
    const app  = createApp();
    const PORT = parseInt(process.env['PORT'] ?? '3000');

    const server = app.listen(PORT, () => {
      logger.info(`Worker PID ${process.pid} listening on :${PORT}`);
    });

    // ── 5. Event Loop Monitor ────────────────────────────────────────
    EventLoopMonitor.start();

    // ── 6. Graceful Shutdown ─────────────────────────────────────────
    const shutdown = async (signal: string): Promise<void> => {
      logger.info(`${signal} received — shutting down gracefully`);
      EventLoopMonitor.stop();

      // Stop accepting new connections; wait for in-flight requests
      server.close(async () => {
        logger.info('HTTP server closed');
        try {
          const { RedisClient }       = await import('./infrastructure/cache/RedisClient');
          const { RabbitMQConnection }= await import('./infrastructure/queue/RabbitMQConnection');
          await DatabaseConnection.closeConnection();
          await RedisClient.disconnect();
          await RabbitMQConnection.close();
          await workerPool.shutdown();
          logger.info('All connections closed — exiting');
          process.exit(0);
        } catch (err) {
          logger.error('Shutdown error', err as Error);
          process.exit(1);
        }
      });

      // Force-exit after 30s if graceful shutdown hangs
      setTimeout(() => {
        logger.error('Graceful shutdown timed out — force exit');
        process.exit(1);
      }, 30_000).unref();
    };

    process.on('SIGTERM',            () => { void shutdown('SIGTERM'); });
    process.on('SIGINT',             () => { void shutdown('SIGINT'); });
    process.on('uncaughtException',  (err) => {
      logger.error('Uncaught exception', err);
      void shutdown('uncaughtException');
    });
    process.on('unhandledRejection', (reason) => {
      logger.error(
        'Unhandled rejection',
        reason instanceof Error ? reason : new Error(String(reason)),
      );
      void shutdown('unhandledRejection');
    });

  } catch (err) {
    logger.error('Worker failed to start', err as Error);
    process.exit(1);
  }
}

// Cluster mode (production) vs single process (development)
if (process.env['CLUSTER_MODE'] === 'true') {
  setupCluster(startWorker);
} else {
  void startWorker();
}
