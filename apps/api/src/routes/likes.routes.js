// apps/api/src/routes/likes.routes.js
import { Router } from "express";
import { likeSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { decide } from "../controllers/likeController.js";

const router = Router();

router.post("/", requireAuth, validate(likeSchema), decide);

export default router;
