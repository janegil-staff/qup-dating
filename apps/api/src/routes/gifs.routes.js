// apps/api/src/routes/gifs.routes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requireAuth } from "../middleware/auth.js";
import { searchGifs } from "../controllers/gifController.js";

const router = Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 60, message: { error: "errors.tooMany" } });

router.get("/", limiter, requireAuth, searchGifs);

export default router;
