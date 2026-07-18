import type { FastifyInstance } from "fastify";
import {
  BUILDINGS,
  buildCostFor,
  buildTimeSecFor,
  buildSchema,
  farmCapacity,
  getQueueSlots,
  productionPerHour,
  pushTokenSchema,
  renameVillageSchema,
  trainSchema,
  warehouseCapacity,
  type BuildingType,
} from "@warband/shared";
import { gameTx, prisma } from "../lib/prisma";
import { scheduleGameJob } from "../lib/queues";
import { authenticate } from "../plugins/auth";
import { queueBuild, cancelBuild, applyCancelBuildJobs } from "../services/construction";
import { GameError, settleResources, usedPopulation } from "../services/economy";
import { queueTrain } from "../services/training";
import { mintCoin } from "../services/conquest";
import { onTutorialEvent } from "../services/tutorial";
import { parse, sendError } from "./helpers";

async function villageView(villageId: string, playerId: string) {
  return gameTx(async (tx) => {
    const village = await settleResources(villageId, tx);
    if (village.playerId !== playerId) throw new GameError("FORBIDDEN", "Not your village");
    const [buildQueue, trainQueue, units, commandsOut, commandsIn, returning, used] =
      await Promise.all([
        tx.buildQueueItem.findMany({ where: { villageId }, orderBy: { completesAt: "asc" } }),
        tx.trainQueueItem.findMany({ where: { villageId }, orderBy: { completesAt: "asc" } }),
        tx.villageUnit.findMany({
          where: { villageId },
          include: { supportFromVillage: { select: { id: true, name: true, playerId: true } } },
        }),
        tx.command.findMany({
          where: { originVillageId: villageId, status: "MARCHING", kind: { not: "RETURN" } },
          include: { units: true, targetVillage: { select: { id: true, name: true, x: true, y: true } } },
        }),
        tx.command.findMany({
          // incoming hostiles are always visible in v1 (Doc 01 §6.4); composition never included
          where: { targetVillageId: villageId, status: "MARCHING", kind: { in: ["ATTACK", "SUPPORT"] } },
          select: {
            id: true, kind: true, arrivesAt: true,
            originVillage: { select: { id: true, name: true, x: true, y: true, player: { select: { name: true } } } },
          },
        }),
        tx.command.findMany({
          where: { targetVillageId: villageId, status: "MARCHING", kind: "RETURN" },
          include: { units: true },
        }),
        usedPopulation(villageId, tx),
      ]);
    return {
      ...village,
      wood: Math.floor(village.wood),
      clay: Math.floor(village.clay),
      iron: Math.floor(village.iron),
      capacity: warehouseCapacity(village.buildings.WAREHOUSE),
      popUsed: used,
      popCap: farmCapacity(village.buildings.FARM),
      rates: {
        wood: productionPerHour(village.buildings.TIMBER, village.worldSpeed),
        clay: productionPerHour(village.buildings.CLAY, village.worldSpeed),
        iron: productionPerHour(village.buildings.IRON, village.worldSpeed),
      },
      buildQueue,
      trainQueue,
      units,
      commandsOut,
      commandsIn,
      returning,
    };
  });
}

export function villageRoutes(app: FastifyInstance) {
  app.addHook("preHandler", authenticate);

  app.get("/villages", async (req, reply) => {
    try {
      const villages = await prisma.village.findMany({
        where: { playerId: req.playerId },
        select: { id: true },
      });
      const views = [];
      for (const v of villages) views.push(await villageView(v.id, req.playerId));
      return reply.send({ villages: views });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.get<{ Params: { id: string } }>("/villages/:id", async (req, reply) => {
    try {
      return reply.send(await villageView(req.params.id, req.playerId));
    } catch (err) {
      return sendError(reply, err);
    }
  });

  // Building catalog for the UI: costs/times/requirements for next level
  app.get<{ Params: { id: string } }>("/villages/:id/build-options", async (req, reply) => {
    try {
      const view = await villageView(req.params.id, req.playerId);
      const options = (Object.keys(BUILDINGS) as BuildingType[]).map((type) => {
        const config = BUILDINGS[type];
        const queued = view.buildQueue.filter((q) => q.buildingType === type).length;
        const targetLevel = view.buildings[type] + queued + 1;
        const requirementsMet = Object.entries(config.requires).every(
          ([reqType, reqLevel]) => view.buildings[reqType as BuildingType] >= (reqLevel ?? 0),
        );
        return {
          type,
          currentLevel: view.buildings[type],
          targetLevel: targetLevel <= config.maxLevel ? targetLevel : null,
          maxLevel: config.maxLevel,
          cost: targetLevel <= config.maxLevel ? buildCostFor(type, targetLevel) : null,
          timeSec: targetLevel <= config.maxLevel
            ? buildTimeSecFor(type, targetLevel, view.buildings.HQ, view.worldSpeed)
            : null,
          requires: config.requires,
          requirementsMet,
        };
      });
      return reply.send({
        options,
        queueSlots: getQueueSlots({ premiumUntil: req.premiumUntil }),
        queueUsed: view.buildQueue.length,
      });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.post<{ Params: { id: string } }>("/villages/:id/build", async (req, reply) => {
    try {
      const body = parse(buildSchema, req.body);
      const result = await gameTx(async (tx) => {
        const r = await queueBuild(
          req.params.id,
          body.type,
          { playerId: req.playerId, premiumUntil: req.premiumUntil },
          tx,
        );
        await onTutorialEvent(req.playerId, req.params.id, { kind: "build", buildingType: body.type }, tx);
        return r;
      });
      await scheduleGameJob("build.complete", result.item.id, result.delayMs);
      return reply.code(201).send({ item: result.item });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.delete<{ Params: { itemId: string } }>("/build-queue/:itemId", async (req, reply) => {
    try {
      const result = await gameTx((tx) => cancelBuild(req.params.itemId, req.playerId, tx));
      await applyCancelBuildJobs(result);
      return reply.send({ ok: true });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.post<{ Params: { id: string } }>("/villages/:id/train", async (req, reply) => {
    try {
      const body = parse(trainSchema, req.body);
      const result = await gameTx(async (tx) => {
        const village = await tx.village.findUnique({
          where: { id: req.params.id },
          select: { playerId: true },
        });
        if (!village || village.playerId !== req.playerId) {
          throw new GameError("FORBIDDEN", "Not your village");
        }
        const r = await queueTrain(req.params.id, body.unitType, body.count, tx);
        await onTutorialEvent(
          req.playerId,
          req.params.id,
          { kind: "train", unitType: body.unitType, count: body.count },
          tx,
        );
        return r;
      });
      await scheduleGameJob("train.complete", result.item.id, result.delayMs);
      return reply.code(201).send({ item: result.item });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  // Doc 03 §8
  app.post<{ Params: { id: string } }>("/villages/:id/mint-coin", async (req, reply) => {
    try {
      const coins = await gameTx(async (tx) => {
        const village = await tx.village.findUnique({
          where: { id: req.params.id },
          select: { playerId: true },
        });
        if (!village || village.playerId !== req.playerId) {
          throw new GameError("FORBIDDEN", "Not your village");
        }
        return mintCoin(req.params.id, req.playerId, tx);
      });
      return reply.send({ coinsMinted: coins });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.patch<{ Params: { id: string } }>("/villages/:id", async (req, reply) => {
    try {
      const body = parse(renameVillageSchema, req.body);
      const updated = await prisma.village.updateMany({
        where: { id: req.params.id, playerId: req.playerId },
        data: { name: body.name },
      });
      if (updated.count === 0) throw new GameError("FORBIDDEN", "Not your village");
      return reply.send({ ok: true });
    } catch (err) {
      return sendError(reply, err);
    }
  });

  app.post("/me/push-token", async (req, reply) => {
    try {
      const body = parse(pushTokenSchema, req.body);
      await prisma.user.update({
        where: { id: req.userId },
        data: { expoPushToken: body.expoPushToken },
      });
      return reply.send({ ok: true });
    } catch (err) {
      return sendError(reply, err);
    }
  });
}
