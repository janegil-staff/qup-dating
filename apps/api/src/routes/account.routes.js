// apps/api/src/routes/account.routes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { changeEmailSchema, changePasswordSchema, deleteAccountSchema, pauseSchema, settingsSchema, verifyEmailSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth, requireSession } from "../middleware/auth.js";
import { changeEmail, changePassword, confirmEmailChange, deleteAccount, downloadData, emailData, setPaused, updateSettings } from "../controllers/accountController.js";

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: { error: "errors.generic" } }); // password guessing
const emailLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, message: { error: "errors.generic" } }); // no inbox flooding

router.delete("/", limiter, requireSession, validate(deleteAccountSchema), deleteAccount);
router.post("/password", limiter, requireAuth, validate(changePasswordSchema), changePassword);
router.post("/email", emailLimiter, requireAuth, validate(changeEmailSchema), changeEmail);
router.post("/email/confirm", limiter, requireAuth, validate(verifyEmailSchema), confirmEmailChange);
router.put("/pause", requireAuth, validate(pauseSchema), setPaused);
router.put("/settings", requireAuth, validate(settingsSchema), updateSettings);
router.get("/export", limiter, requireAuth, downloadData);
router.post("/export-email", emailLimiter, requireAuth, emailData);

export default router;
