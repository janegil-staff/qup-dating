// apps/api/src/routes/profile.routes.js
import { Router } from "express";
import { locationSchema, profileSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { updateLocation, updateProfile } from "../controllers/profileController.js";

const router = Router();

router.use(requireAuth);
router.put("/", validate(profileSchema), updateProfile);
router.put("/location", validate(locationSchema), updateLocation);

export default router;
