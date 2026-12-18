// apps/api/src/routes/matches.routes.js
import { Router } from "express";
import { messageSchema, reactionSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { limits } from "../middleware/limits.js";
import { startCall } from "../controllers/callController.js";
import { chatPhotoSign, deleteMessage, listMatches, listMessages, react, readMatch, sendMessage, unmatch, unreadCount } from "../controllers/matchController.js";

const router = Router();

router.use(requireAuth);
router.get("/", listMatches);
router.get("/unread", unreadCount);
router.get("/:id/messages", listMessages);
router.post("/:id/messages", limits.messages, validate(messageSchema), sendMessage);
router.post("/:id/read", readMatch);
router.post("/:id/unmatch", unmatch);
router.post("/:id/call", limits.calls, startCall);
router.post("/:id/photo-sign", chatPhotoSign);
router.post("/:id/messages/:messageId/reaction", limits.reactions, validate(reactionSchema), react);
router.delete("/:id/messages/:messageId", limits.reactions, deleteMessage);

export default router;
