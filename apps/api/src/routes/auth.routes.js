// apps/api/src/routes/auth.routes.js
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { loginSchema, registerSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { login, logout, me, register } from "../controllers/authController.js";

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { error: "errors.generic" } });

router.post("/register", limiter, validate(registerSchema), register);
router.post("/login", limiter, validate(loginSchema), login);
router.post("/logout", logout);
router.get("/me", requireAuth, me);

export default router;
