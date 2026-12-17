// apps/api/src/routes/realtime.routes.js
import { Router } from "express";
import { pushTokenSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { addPushToken, realtimeToken, removePushToken } from "../controllers/realtimeController.js";

const router = Router();

router.get("/realtime/token", requireAuth, realtimeToken);
router.post("/push-token", requireAuth, validate(pushTokenSchema), addPushToken);
router.delete("/push-token", requireAuth, validate(pushTokenSchema), removePushToken);

export default router;
