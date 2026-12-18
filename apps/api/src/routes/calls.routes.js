// apps/api/src/routes/calls.routes.js
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { acceptCall, declineCall, endCall, incomingCall } from "../controllers/callController.js";

const router = Router();

router.use(requireAuth);
router.get("/incoming", incomingCall);
router.post("/:id/accept", acceptCall);
router.post("/:id/decline", declineCall);
router.post("/:id/end", endCall);

export default router;
