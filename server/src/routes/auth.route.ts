import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { login, signUp } from "../controllers/auth/postRequests.controller.js";
import { checkUsername, getMe } from "../controllers/auth/getRequests.controller.js";

const router = Router();

router.post("/sign-up", signUp);
router.post("/login", login);
router.get("/username/:username", checkUsername);
router.get("/me", authMiddleware, getMe);

export default router;
