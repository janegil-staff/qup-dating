// apps/api/src/routes/admin.routes.js
import { Router } from "express";
import { photoDecisionSchema, resolveReportSchema, verifyDecisionSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { decidePhoto, decideVerification, testError, getReport, listHeldPhotos, listReports, listVerifications, resolveReport, summary, unban } from "../controllers/adminController.js";

const router = Router();

router.use(requireAuth, requireAdmin);
router.get("/summary", summary);
router.get("/reports", listReports);
router.get("/reports/:id", getReport);
router.post("/reports/:id/resolve", validate(resolveReportSchema), resolveReport);
router.post("/users/:id/unban", unban);
router.get("/verifications", listVerifications);
router.post("/verifications/:id", validate(verifyDecisionSchema), decideVerification);
router.get("/photos", listHeldPhotos);
router.get("/test-error", testError);
router.post("/photos", validate(photoDecisionSchema), decidePhoto);

export default router;
