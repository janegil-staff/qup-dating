// apps/api/src/server.js
import http from "node:http";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { connectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { initRealtime } from "./lib/realtime.js";
import { allowed, markRead, otherInMatch, peersOf, touch } from "./lib/chat.js";

await connectDb();

const server = http.createServer(createApp());
initRealtime(server, { corsOrigins: env.corsOrigins, otherInMatch, peersOf, markRead, touch, allowed });
server.listen(env.port, () => console.log(`Qup Dating API on port ${env.port} (with real-time chat)`));

// On a deploy the host sends SIGTERM: finish open requests, then close the database connection
let stopping = false;
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal}: shutting down`);
    setTimeout(() => process.exit(0), 10_000).unref(); // don't wait forever on open sockets
    server.close(async () => {
      await mongoose.disconnect().catch(() => {});
      process.exit(0);
    });
    server.closeAllConnections?.(); // websockets and keep-alive connections
  });
}
