// apps/api/src/routes/likes.routes.js
import { Router } from "express";
import { likeSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { limits } from "../middleware/limits.js";
import { decide, received, undo } from "../controllers/likeController.js";

const router = Router();

router.use(requireAuth);
router.get("/received", received);
router.post("/", limits.likes, validate(likeSchema), decide);
router.delete("/:userId", undo);

export default router;
