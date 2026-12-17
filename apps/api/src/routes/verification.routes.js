// apps/api/src/routes/verification.routes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { verifySubmitSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { start, submit } from "../controllers/verificationController.js";

const router = Router();
const attempts = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { error: "errors.generic" } });

router.use(requireAuth);
router.post("/start", attempts, start);
router.post("/", validate(verifySubmitSchema), submit);

export default router;
