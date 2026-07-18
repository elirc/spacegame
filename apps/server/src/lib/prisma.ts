import { PrismaClient, Prisma } from "@prisma/client";

export const prisma = new PrismaClient();

/** The transaction client type used by every service helper. */
export type Tx = Prisma.TransactionClient;

/** Serializable-ish interactive transaction with sane timeouts for game logic. */
export const gameTx = <T>(fn: (tx: Tx) => Promise<T>): Promise<T> =>
  prisma.$transaction(fn, { maxWait: 10_000, timeout: 30_000 });
