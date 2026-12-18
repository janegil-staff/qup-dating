// apps/api/src/routes/admin.routes.js
import { Router } from "express";
import { adminBanSchema, adminRoleSchema, photoDecisionSchema, resolveReportSchema, seedActionSchema, verifyDecisionSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { banUser, deleteUser, getUser, listUsers, setRole } from "../controllers/adminUsersController.js";
import { decidePhoto, decideVerification, testError, getReport, listHeldPhotos, listReports, listVerifications, resolveReport, runSeed, seedStatus, summary, unban } from "../controllers/adminController.js";

const router = Router();

router.use(requireAuth, requireAdmin);
router.get("/summary", summary);
router.get("/reports", listReports);
router.get("/reports/:id", getReport);
router.post("/reports/:id/resolve", validate(resolveReportSchema), resolveReport);
router.get("/users", listUsers);
router.get("/users/:id", getUser);
router.post("/users/:id/ban", validate(adminBanSchema), banUser);
router.post("/users/:id/unban", unban);
router.post("/users/:id/role", validate(adminRoleSchema), setRole);
router.delete("/users/:id", deleteUser);
router.get("/verifications", listVerifications);
router.post("/verifications/:id", validate(verifyDecisionSchema), decideVerification);
router.get("/photos", listHeldPhotos);
router.get("/test-error", testError);
router.post("/photos", validate(photoDecisionSchema), decidePhoto);
router.get("/seed", seedStatus);
router.post("/seed", validate(seedActionSchema), runSeed);

export default router;
