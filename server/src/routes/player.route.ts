import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { playingMiddleware } from "../middlewares/playing.middleware.js";
import { getProgress } from "../controllers/player/getRequests.controller.js";
import { acceptQuest, collectItem, turnInQuest } from "../controllers/player/postRequests.controller.js";
import { updatePosition } from "../controllers/player/updateRequests.controller.js";

const router = Router();

// everything here needs a token AND one of the world's player slots
router.use(authMiddleware, playingMiddleware);

router.get("/progress", getProgress);
router.patch("/position", updatePosition);
router.post("/collect/:spawn_id", collectItem);
router.post("/quests/:quest_id/accept", acceptQuest);
router.post("/quests/:quest_id/turn-in", turnInQuest);

export default router;
