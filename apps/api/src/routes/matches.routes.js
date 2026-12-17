// apps/api/src/routes/matches.routes.js
import { Router } from "express";
import { messageSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { listMatches, listMessages, readMatch, sendMessage } from "../controllers/matchController.js";

const router = Router();

router.use(requireAuth);
router.get("/", listMatches);
router.get("/:id/messages", listMessages);
router.post("/:id/messages", validate(messageSchema), sendMessage);
router.post("/:id/read", readMatch);

export default router;
