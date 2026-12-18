// apps/api/src/routes/profile.routes.js
import { Router } from "express";
import { locationSchema, profileSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { limits } from "../middleware/limits.js";
import { updateLocation, updateProfile } from "../controllers/profileController.js";

const router = Router();

router.use(requireAuth);
router.put("/", limits.profile, validate(profileSchema), updateProfile);
router.put("/location", limits.profile, validate(locationSchema), updateLocation);

export default router;
