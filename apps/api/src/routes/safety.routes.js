// apps/api/src/routes/safety.routes.js
import { Router } from "express";
import { blockSchema, reportSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { limits } from "../middleware/limits.js";
import { block, report } from "../controllers/safetyController.js";

const router = Router();

router.use(requireAuth);
router.post("/block", limits.blocks, validate(blockSchema), block);
router.post("/report", limits.reports, validate(reportSchema), report);

export default router;
