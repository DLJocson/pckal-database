/*
    File: backend/src/server.ts
    Target Object(s): HTTP server startup, graceful shutdown (SIGINT/SIGTERM), MySQL pool drain
    Description: Process entry point. Imports the app factory from app.ts, binds the configured PORT, and wires graceful shutdown that closes the HTTP server and ends all mysql2 pools from database.config.ts.
    Prerequisites: backend/src/app.ts, backend/src/config/environment.config.ts, backend/src/config/database.config.ts
*/

import { createApp } from './app';
import { env } from './config/environment.config';
import { closeAllPools } from './config/database.config';
import type { Server } from 'http';

const app = createApp();

const server: Server = app.listen(env.PORT, () => {
  console.log(`[pckal-api] listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[pckal-api] ${signal} received, shutting down gracefully...`);
  server.close(async () => {
    await closeAllPools().catch((err) => console.error('[pckal-api] pool close error', err));
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
