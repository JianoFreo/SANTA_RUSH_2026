import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { playingMiddleware } from "../middlewares/playing.middleware.js";
import { getActiveRun, getLeaderboard } from "../controllers/city/getRequests.controller.js";
import { deliver, endRun, reportBusted, startRun } from "../controllers/city/postRequests.controller.js";

const router = Router();

// public
router.get("/leaderboard", getLeaderboard);

// players in the world only
router.get("/runs/active", authMiddleware, playingMiddleware, getActiveRun);
router.post("/runs", authMiddleware, playingMiddleware, startRun);
router.post("/runs/:run_id/deliveries", authMiddleware, playingMiddleware, deliver);
router.post("/runs/:run_id/busted", authMiddleware, playingMiddleware, reportBusted);
router.post("/runs/:run_id/end", authMiddleware, playingMiddleware, endRun);

export default router;
