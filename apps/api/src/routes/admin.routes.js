// apps/api/src/routes/admin.routes.js
import { Router } from "express";
import { resolveReportSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { getReport, listReports, resolveReport, summary, unban } from "../controllers/adminController.js";

const router = Router();

router.use(requireAuth, requireAdmin);
router.get("/summary", summary);
router.get("/reports", listReports);
router.get("/reports/:id", getReport);
router.post("/reports/:id/resolve", validate(resolveReportSchema), resolveReport);
router.post("/users/:id/unban", unban);

export default router;
