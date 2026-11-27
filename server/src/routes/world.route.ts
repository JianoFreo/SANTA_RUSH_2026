import { Router } from "express";
import { getBoard, getVillager, getWorld } from "../controllers/world/getRequests.controller.js";
import { getVillageStreamStats, streamVillage } from "../services/village-sse/index.js";

const router = Router();

router.get("/", getWorld);
router.get("/villagers/:villager_id", getVillager);
router.get("/board", getBoard);
router.get("/board/stream", streamVillage);
router.get("/board/stream/stats", getVillageStreamStats);

export default router;
