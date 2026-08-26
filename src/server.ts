import { createApp } from './app';
import { env } from '@/config/env';

/**
 * Server entrypoint — the only file that binds to a port.
 * Importing `env` here also triggers env validation before we start listening.
 */
const app = createApp();

app.listen(env.PORT, () => {
  console.log(`🚀 Server running at http://localhost:${env.PORT} [${env.NODE_ENV}]`);
});
