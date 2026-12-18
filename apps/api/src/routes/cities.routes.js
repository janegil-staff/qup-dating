// apps/api/src/routes/cities.routes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireAuth } from "../middleware/auth.js";
import { search } from "../controllers/cityController.js";

const router = Router();
const typing = rateLimit({ windowMs: 60 * 1000, limit: 120, message: { error: "errors.tooMany" } });

router.get("/", requireAuth, typing, search);

export default router;
