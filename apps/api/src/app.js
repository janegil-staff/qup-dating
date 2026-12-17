// apps/api/src/app.js
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import routes from "./routes/index.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { realClientIp } from "./lib/clientIp.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1); // DigitalOcean / Vercel sit in front
  app.disable("x-powered-by");
  app.use(realClientIp({ proxySecret: env.proxySecret, ipHeader: env.clientIpHeader }));
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigins, credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use("/api", routes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
