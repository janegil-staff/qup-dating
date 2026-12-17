// apps/api/src/server.js
import http from "node:http";
import { createApp } from "./app.js";
import { connectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { initRealtime } from "./lib/realtime.js";
import { allowed, markRead, otherInMatch, peersOf, touch } from "./lib/chat.js";

await connectDb();

const server = http.createServer(createApp());
initRealtime(server, { corsOrigins: env.corsOrigins, otherInMatch, peersOf, markRead, touch, allowed });
server.listen(env.port, () => console.log(`Qup Dating API on http://localhost:${env.port} (with real-time chat)`));
