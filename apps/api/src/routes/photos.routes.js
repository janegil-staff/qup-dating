// apps/api/src/routes/photos.routes.js
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { photoAddSchema, photoOrderSchema } from "@qup-dating/shared/schemas";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { addPhoto, deletePhoto, orderPhotos, sign } from "../controllers/photoController.js";

const router = Router();
const uploads = rateLimit({ windowMs: 60 * 60 * 1000, limit: 60, message: { error: "errors.tooMany" } });

router.use(requireAuth);
router.post("/sign", uploads, sign);
router.post("/", validate(photoAddSchema), addPhoto);
router.put("/order", validate(photoOrderSchema), orderPhotos);
router.delete("/:index", deletePhoto);

export default router;
