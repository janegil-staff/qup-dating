// apps/api/src/routes/discover.routes.js
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { discover } from "../controllers/discoverController.js";

const router = Router();

router.get("/", requireAuth, discover);

export default router;
