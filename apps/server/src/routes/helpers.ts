import type { FastifyReply } from "fastify";
import type { z } from "zod";
import { GameError } from "../services/economy";

export const parse = <T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> => {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new GameError("VALIDATION", result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  return result.data;
};

export const sendError = (reply: FastifyReply, err: unknown) => {
  if (err instanceof GameError) {
    const status =
      err.code === "VALIDATION" ? 400
      : err.code === "FORBIDDEN" ? 403
      : err.code === "NOT_FOUND" || err.code === "VILLAGE_NOT_FOUND" ? 404
      : 409;
    return reply.code(status).send({ code: err.code, message: err.message });
  }
  console.error(err);
  return reply.code(500).send({ code: "INTERNAL", message: "Internal server error" });
};
