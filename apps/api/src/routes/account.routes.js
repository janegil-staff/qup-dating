// apps/api/src/routes/account.routes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { deleteAccountSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireSession } from "../middleware/auth.js";
import { deleteAccount } from "../controllers/accountController.js";

const router = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, message: { error: "errors.generic" } }); // password guessing

router.delete("/", limiter, requireSession, validate(deleteAccountSchema), deleteAccount);

export default router;
