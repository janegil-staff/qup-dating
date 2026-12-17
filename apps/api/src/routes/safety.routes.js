// apps/api/src/routes/safety.routes.js
import { Router } from "express";
import { blockSchema, reportSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { block, report } from "../controllers/safetyController.js";

const router = Router();

router.use(requireAuth);
router.post("/block", validate(blockSchema), block);
router.post("/report", validate(reportSchema), report);

export default router;
