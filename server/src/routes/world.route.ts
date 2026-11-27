import { Router } from "express";
import { getBoard, getLobby, getVillager, getWorld } from "../controllers/world/getRequests.controller.js";

const router = Router();

router.get("/", getWorld);
router.get("/villagers/:villager_id", getVillager);
router.get("/board", getBoard);
router.get("/lobby", getLobby);

export default router;
