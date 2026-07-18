import Fastify from "fastify";
import cors from "@fastify/cors";
import { env } from "./lib/env";
import { authRoutes } from "./routes/auth";
import { villageRoutes } from "./routes/villages";
import { commandRoutes } from "./routes/commands";
import { miscRoutes } from "./routes/misc";
import { allianceRoutes } from "./routes/alliances";
import { communityRoutes } from "./routes/community";
import { adminRoutes } from "./routes/admin";

/** Build the Fastify app (no listen, no workers) — shared by boot and tests. */
export async function buildApp(options: { logger?: boolean } = {}) {
  const app = Fastify({ logger: options.logger ?? env.NODE_ENV === "development" });
  await app.register(cors, { origin: true });

  app.get("/health", async () => ({ ok: true, now: new Date().toISOString() }));

  authRoutes(app); // public
  await app.register(async (scope) => villageRoutes(scope));
  await app.register(async (scope) => commandRoutes(scope));
  await app.register(async (scope) => miscRoutes(scope));
  await app.register(async (scope) => allianceRoutes(scope));
  await app.register(async (scope) => communityRoutes(scope));
  await app.register(async (scope) => adminRoutes(scope));

  return app;
}
