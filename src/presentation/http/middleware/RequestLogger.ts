import morgan from 'morgan';
import { Logger } from '../../../shared/utils/Logger';

const logger = Logger.getInstance();

export const requestLogger = morgan(
  ':method :url :status :res[content-length] - :response-time ms',
  {
    stream: { write: (msg: string) => logger.info(msg.trim()) },
    // Skip health check noise in production
    skip: (_req, res) =>
      process.env['NODE_ENV'] === 'production' && res.statusCode < 400,
  },
);
