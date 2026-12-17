// apps/api/src/routes/auth.routes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, socialCompleteSchema, socialSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { forgotPassword, login, logout, me, register, resetPassword, social, socialComplete } from "../controllers/authController.js";

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { error: "errors.generic" } });
const emailLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, message: { error: "errors.generic" } }); // no inbox flooding

router.post("/register", limiter, validate(registerSchema), register);
router.post("/login", limiter, validate(loginSchema), login);
router.post("/social", limiter, validate(socialSchema), social);
router.post("/social/complete", limiter, validate(socialCompleteSchema), socialComplete);
router.post("/logout", logout);
router.post("/forgot-password", emailLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", limiter, validate(resetPasswordSchema), resetPassword);
router.get("/me", requireAuth, me);

export default router;
