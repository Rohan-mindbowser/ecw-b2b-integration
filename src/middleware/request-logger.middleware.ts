import type { Request, Response, NextFunction } from 'express';

/**
 * Minimal request logger — logs method, path, status and duration.
 * Swap for pino/winston in a real production setup.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} → ${res.statusCode} (${durationMs}ms)`);
  });

  next();
}
