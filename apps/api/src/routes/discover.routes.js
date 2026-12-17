// apps/api/src/routes/discover.routes.js
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { discover, picks } from "../controllers/discoverController.js";

const router = Router();

router.get("/", requireAuth, discover);
router.get("/picks", requireAuth, picks);

export default router;
