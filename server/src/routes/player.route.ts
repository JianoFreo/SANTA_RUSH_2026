import { Router } from "express";
import { saveMiddleware } from "../middlewares/save.middleware.js";
import { getSave } from "../controllers/player/getRequests.controller.js";
import {
  acceptQuest,
  collectItem,
  createSave,
  launchSleigh,
  turnInQuest,
} from "../controllers/player/postRequests.controller.js";
import { updateSave } from "../controllers/player/updateRequests.controller.js";

const router = Router();

router.post("/saves", createSave);

router.get("/saves/:save_id", saveMiddleware, getSave);
router.patch("/saves/:save_id", saveMiddleware, updateSave);
router.post("/saves/:save_id/collect/:spawn_id", saveMiddleware, collectItem);
router.post("/saves/:save_id/quests/:quest_id/accept", saveMiddleware, acceptQuest);
router.post("/saves/:save_id/quests/:quest_id/turn-in", saveMiddleware, turnInQuest);
router.post("/saves/:save_id/launch", saveMiddleware, launchSleigh);

export default router;
